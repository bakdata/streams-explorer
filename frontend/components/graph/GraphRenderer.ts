import type { AppStatus, GraphEdge, GraphModel, GraphNode } from "./model";
import { isApp } from "./model";
import type { PipelineLabel } from "./pipelineLabels";
import {
  COUNT_FONT,
  getPipelines,
  NAME_FONT,
  placeLabels,
} from "./pipelineLabels";
import type { GraphTheme } from "./theme";
import { lightTheme } from "./theme";

export const CARD_ZOOM = 0.35;
const STRAIGHT_EDGE_ZOOM = 0.12;
const DOT_RADIUS = 2.5;
const DOT_SPEED = 55;
const DOT_DISTANCE = 60;
const DOT_INTERVAL = 1000 / 24;

export interface View {
  x: number;
  y: number;
  zoom: number;
}

export interface Hover {
  node?: GraphNode;
  pipeline?: string;
}

interface Curve {
  edge: GraphEdge;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  bend: number;
}

const overviewSize = (node: GraphNode) =>
  isApp(node.type) ? { width: 190, height: 58 } : { width: 120, height: 34 };

const toCurve = (edge: GraphEdge, isOverview: boolean): Curve => {
  const { source, target } = edge;
  const width = (node: GraphNode) =>
    isOverview ? overviewSize(node).width : node.width;
  const x1 = source.x + width(source) / 2;
  const x2 = target.x - width(target) / 2;
  const bend = Math.max(40, Math.abs(x2 - x1) / 2);
  return { edge, x1, y1: source.y, x2, y2: target.y, bend };
};

/** Draws edges and the zoomed-out nodes. Cards are drawn by React. */
export class GraphRenderer {
  private readonly still: CanvasRenderingContext2D;
  private readonly motion: CanvasRenderingContext2D;
  private readonly pipelines;
  private readonly cardCurves: Curve[];
  private readonly overviewCurves: Curve[];
  private readonly failed = new Set<string>();
  private theme: GraphTheme = lightTheme;
  private statuses: ReadonlyMap<string, AppStatus> = new Map();
  private active: ReadonlySet<string> = new Set();
  private view: View = { x: 0, y: 0, zoom: 1 };
  private hover: Hover = {};
  private width = 0;
  private height = 0;
  private visibleLabels: PipelineLabel[] = [];
  private placed: { zoom: number; labels: PipelineLabel[] } | undefined;
  private moving: Curve[] = [];
  private frame: number | undefined;
  private motionFrame: number | undefined;
  private lastMotion = 0;

  constructor(
    private readonly stillCanvas: HTMLCanvasElement,
    private readonly motionCanvas: HTMLCanvasElement,
    private readonly model: GraphModel
  ) {
    this.still = stillCanvas.getContext("2d")!;
    this.motion = motionCanvas.getContext("2d")!;
    this.pipelines = getPipelines(model);
    this.cardCurves = model.edges.map((edge) => toCurve(edge, false));
    this.overviewCurves = model.edges.map((edge) => toCurve(edge, true));
  }

  destroy() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.stopMotion();
  }

  setSize(width: number, height: number) {
    this.width = width;
    this.height = height;
    for (const canvas of [this.stillCanvas, this.motionCanvas]) {
      canvas.width = width * devicePixelRatio;
      canvas.height = height * devicePixelRatio;
    }
    this.requestDraw();
  }

  setView(view: View) {
    this.view = view;
    // the cards move right away, a frame of delay would tear the edges off
    this.draw();
    if (this.moving.length > 0) this.drawDots(performance.now());
  }

  setTheme(theme: GraphTheme) {
    this.theme = theme;
    this.requestDraw();
  }

  setStatuses(statuses: ReadonlyMap<string, AppStatus>) {
    this.statuses = statuses;
    this.failed.clear();
    for (const [id, status] of statuses) {
      if (status === "failed") this.failed.add(id);
    }
    this.placed = undefined;
    this.requestDraw();
  }

  setActiveEdges(active: ReadonlySet<string>) {
    this.active = active;
    this.requestDraw();
  }

  setHover(hover: Hover) {
    if (
      hover.node === this.hover.node
      && hover.pipeline === this.hover.pipeline
    ) return;
    this.hover = hover;
    this.requestDraw();
  }

  hitTest(x: number, y: number): Hover {
    const { zoom } = this.view;
    if (zoom >= CARD_ZOOM) return {};
    const label = this.visibleLabels.find((label) =>
      x >= label.x
      && x <= label.x + label.width
      && y >= label.y
      && y <= label.y + label.height
    );
    if (label) return { pipeline: label.name };

    const graphX = (x - this.view.x) / zoom;
    const graphY = (y - this.view.y) / zoom;
    let node: GraphNode | undefined;
    let nearest = 5 / zoom;
    for (const candidate of this.model.nodes) {
      const { width, height } = overviewSize(candidate);
      const distance = Math.hypot(
        Math.max(0, Math.abs(candidate.x - graphX) - width / 2),
        Math.max(0, Math.abs(candidate.y - graphY) - height / 2)
      );
      if (distance < nearest) {
        nearest = distance;
        node = candidate;
      }
    }
    return { node };
  }

  private requestDraw() {
    this.frame ??= requestAnimationFrame(() => {
      this.frame = undefined;
      this.draw();
    });
  }

  private transform(context: CanvasRenderingContext2D) {
    const { x, y, zoom } = this.view;
    const ratio = devicePixelRatio;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.width * ratio, this.height * ratio);
    context.setTransform(
      zoom * ratio,
      0,
      0,
      zoom * ratio,
      x * ratio,
      y * ratio
    );
  }

  private visibleArea() {
    const { x, y, zoom } = this.view;
    return {
      x1: -x / zoom,
      y1: -y / zoom,
      x2: (this.width - x) / zoom,
      y2: (this.height - y) / zoom,
    };
  }

  private isInHoveredPipeline(node: GraphNode) {
    const { pipeline } = this.hover;
    return !pipeline || node.pipelines.includes(pipeline);
  }

  private draw() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    const isOverview = this.view.zoom < CARD_ZOOM;
    const area = this.visibleArea();
    const curves = (isOverview ? this.overviewCurves : this.cardCurves).filter(
      ({ x1, y1, x2, y2, bend }) =>
        Math.max(x1, x2) + bend > area.x1
        && Math.min(x1, x2) - bend < area.x2
        && Math.max(y1, y2) > area.y1
        && Math.min(y1, y2) < area.y2
    );
    this.transform(this.still);
    this.drawEdges(curves);
    this.visibleLabels = [];
    if (isOverview) {
      this.drawNodes(area);
      this.drawLabels();
    } else {
      this.drawArrows(curves);
    }

    this.moving = isOverview
      ? []
      : curves.filter(({ edge }) => this.active.has(edge.id));
    if (this.moving.length > 0) this.startMotion();
    else this.stopMotion();
  }

  private drawEdges(curves: Curve[]) {
    const context = this.still;
    const { zoom } = this.view;
    context.globalAlpha = this.hover.pipeline ? 0.35 : 1;
    context.lineWidth = Math.max(1.4, 0.7 / zoom);
    for (const isActive of [false, true]) {
      context.strokeStyle = isActive ? this.theme.activeEdge : this.theme.edge;
      context.beginPath();
      for (const { edge, x1, y1, x2, y2, bend } of curves) {
        if (this.active.has(edge.id) !== isActive) continue;
        context.moveTo(x1, y1);
        if (zoom < STRAIGHT_EDGE_ZOOM) context.lineTo(x2, y2);
        else context.bezierCurveTo(x1 + bend, y1, x2 - bend, y2, x2, y2);
      }
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  private drawArrows(curves: Curve[]) {
    const context = this.still;
    context.fillStyle = this.theme.arrow;
    context.beginPath();
    for (const { x2, y2 } of curves) {
      context.moveTo(x2, y2);
      context.lineTo(x2 - 8, y2 - 4);
      context.lineTo(x2 - 8, y2 + 4);
    }
    context.fill();
  }

  private getColor({ id, type }: GraphNode) {
    const { nodes } = this.theme;
    if (isApp(type)) return nodes[this.statuses.get(id) ?? "unknown"];
    return nodes[type] ?? nodes.other;
  }

  private drawNodes(area: ReturnType<GraphRenderer["visibleArea"]>) {
    const context = this.still;
    const { zoom } = this.view;
    const visible = this.model.nodes.filter(({ x, y }) =>
      x > area.x1 - 100
      && x < area.x2 + 100
      && y > area.y1 - 50
      && y < area.y2 + 50
    );
    const groups = Map.groupBy(
      visible,
      (node) => `${this.isInHoveredPipeline(node)} ${this.getColor(node)}`
    );
    for (const nodes of groups.values()) {
      context.globalAlpha = this.isInHoveredPipeline(nodes[0]) ? 1 : 0.18;
      context.fillStyle = this.getColor(nodes[0]);
      context.beginPath();
      for (const node of nodes) {
        const { width, height } = overviewSize(node);
        const x = node.x - width / 2;
        const y = node.y - height / 2;
        if (zoom < 0.08) context.rect(x, y, width, height);
        else context.roundRect(x, y, width, height, isApp(node.type) ? 12 : 17);
      }
      context.fill();
    }
    for (const node of visible) {
      if (this.failed.has(node.id)) this.drawFailure(node);
    }
    context.globalAlpha = 1;
    if (this.hover.node) this.drawOutline(this.hover.node);
  }

  private drawFailure(node: GraphNode) {
    const context = this.still;
    const { x, y } = node;
    const radius = Math.max(40, 5 / this.view.zoom);
    const circle = (size: number, color: string) => {
      context.fillStyle = color;
      context.beginPath();
      context.arc(x, y, size, 0, 2 * Math.PI);
      context.fill();
    };
    context.globalAlpha = this.isInHoveredPipeline(node) ? 1 : 0.2;
    circle(radius * 1.9, this.theme.failedGlow);
    circle(radius, this.theme.failed);
    context.fillStyle = this.theme.failedMark;
    const bar = radius * 0.24;
    context.fillRect(x - bar / 2, y - radius * 0.55, bar, radius * 0.65);
    context.fillRect(x - bar / 2, y + radius * 0.3, bar, bar);
  }

  private drawOutline(node: GraphNode) {
    const context = this.still;
    const gap = 3 / this.view.zoom;
    const { width, height } = overviewSize(node);
    context.strokeStyle = this.theme.outline;
    context.lineWidth = 2 / this.view.zoom;
    context.beginPath();
    context.roundRect(
      node.x - width / 2 - gap,
      node.y - height / 2 - gap,
      width + 2 * gap,
      height + 2 * gap,
      14
    );
    context.stroke();
  }

  private readonly measure = (text: string, font: string) => {
    this.still.font = font;
    return this.still.measureText(text).width;
  };

  private drawLabels() {
    const context = this.still;
    const { x, y, zoom } = this.view;
    if (this.placed?.zoom !== zoom) {
      this.placed = {
        zoom,
        labels: placeLabels(
          this.pipelines,
          this.model.nodes,
          this.failed,
          zoom,
          this.measure
        ),
      };
    }
    this.visibleLabels = this.placed.labels
      .map((label) => ({ ...label, x: label.x + x, y: label.y + y }))
      .filter((label) =>
        label.x < this.width
        && label.x + label.width > 0
        && label.y < this.height
        && label.y + label.height > 0
      );

    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    context.textBaseline = "middle";
    context.lineJoin = "round";
    for (const label of this.visibleLabels) {
      const isHovered = this.hover.pipeline === label.name;
      context.globalAlpha = this.hover.pipeline && !isHovered ? 0.35 : 1;
      if (isHovered) {
        context.fillStyle = this.theme.halo;
        context.strokeStyle = this.theme.arrow;
        context.lineWidth = 1;
        context.beginPath();
        context.roundRect(label.x, label.y, label.width, label.height, 6);
        context.fill();
        context.stroke();
      }
      const write = (text: string, x: number, font: string, color: string) => {
        const y = label.y + label.height / 2;
        context.font = font;
        context.strokeStyle = this.theme.halo;
        context.lineWidth = 4;
        context.strokeText(text, x, y);
        context.fillStyle = color;
        context.fillText(text, x, y);
      };
      write(label.name, label.x + 7, NAME_FONT, this.theme.text);
      if (label.count) {
        write(
          label.count,
          label.x + 15 + label.nameWidth,
          COUNT_FONT,
          this.theme.failedText
        );
      }
    }
    context.globalAlpha = 1;
  }

  private startMotion() {
    this.motionFrame ??= requestAnimationFrame(this.move);
  }

  private stopMotion() {
    if (!this.motionFrame) return;
    cancelAnimationFrame(this.motionFrame);
    this.motionFrame = undefined;
    this.motion.setTransform(1, 0, 0, 1, 0, 0);
    this.motion.clearRect(
      0,
      0,
      this.motionCanvas.width,
      this.motionCanvas.height
    );
  }

  private readonly move = (time: number) => {
    this.motionFrame = requestAnimationFrame(this.move);
    if (time - this.lastMotion >= DOT_INTERVAL) this.drawDots(time);
  };

  private drawDots(time: number) {
    this.lastMotion = time;
    this.transform(this.motion);
    this.motion.fillStyle = this.theme.dot;
    this.motion.beginPath();
    for (const { x1, y1, x2, y2, bend } of this.moving) {
      const length = Math.abs(x2 - x1) + Math.abs(y2 - y1);
      const count = Math.max(
        1,
        Math.min(12, Math.round(length / DOT_DISTANCE))
      );
      for (let i = 0; i < count; i++) {
        const t = ((time / 1000) * (DOT_SPEED / length) + i / count) % 1;
        const u = 1 - t;
        const start = u * u * u + 3 * u * u * t;
        const end = 3 * u * t * t + t * t * t;
        const x = start * x1 + end * x2 + 3 * u * t * (u - t) * bend;
        const y = start * y1 + end * y2;
        this.motion.moveTo(x + DOT_RADIUS, y);
        this.motion.arc(x, y, DOT_RADIUS, 0, 2 * Math.PI);
      }
    }
    this.motion.fill();
  }
}
