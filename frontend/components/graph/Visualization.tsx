import type { Viewport } from "@xyflow/react";
import {
  ReactFlow,
  ReactFlowProvider,
  useOnViewportChange,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ExpandOutlined, MinusOutlined, PlusOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { MouseEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Graph, Metric } from "../../lib/api/model";
import { useTheme } from "../../lib/theme";
import NodeIcon from "../NodeIcon";
import style from "./graph.module.css";
import type { Hover } from "./GraphRenderer";
import { CARD_ZOOM, GraphRenderer } from "./GraphRenderer";
import type { AppStatus, Bounds, GraphModel } from "./model";
import { buildModel, formatMetrics, getActiveEdges, getBounds } from "./model";
import type { CardNode } from "./NodeCard";
import NodeCard, { Metrics } from "./NodeCard";
import { darkTheme, lightTheme } from "./theme";

const nodeTypes = { card: NodeCard };
const MIN_ZOOM = 0.002;
const CELL_WIDTH = 600;
const CELL_HEIGHT = 400;
const PADDING = 40;
const LABEL_SPACE = 160;
const NO_INSETS = { right: 0, bottom: 0 };
const NO_EDGES: ReadonlySet<string> = new Set();

interface GraphVisualizationProps {
  data: Graph;
  metrics: Metric[] | undefined;
  statuses: ReadonlyMap<string, AppStatus>;
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  width: number;
  height: number;
  /** Space that the details cover, in pixels. */
  insets?: { right: number; bottom: number };
  focus: { id: string } | undefined;
  animate: boolean;
}

function measureText(text: string, font: string) {
  measureText.context ??= document.createElement("canvas").getContext("2d")!;
  measureText.context.font = font;
  return measureText.context.measureText(text).width;
}
measureText.context = undefined as CanvasRenderingContext2D | undefined;

function getOverview(model: GraphModel, width: number, height: number) {
  const { x1, y1, x2, y2 } = getBounds(model.nodes);
  const hasLabels = new Set(model.nodes.flatMap((n) => n.pipelines)).size > 1;
  const left = hasLabels ? LABEL_SPACE : PADDING;
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(
      1,
      (width - left - PADDING) / (x2 - x1),
      (height - 2 * PADDING) / (y2 - y1)
    )
  );
  return {
    x: (left + width - PADDING) / 2 - ((x1 + x2) / 2) * zoom,
    y: height / 2 - ((y1 + y2) / 2) * zoom,
    zoom,
  };
}

const Flow = ({
  data,
  metrics,
  statuses,
  selectedId,
  onSelect,
  width,
  height,
  insets = NO_INSETS,
  focus,
  animate,
}: GraphVisualizationProps) => {
  const still = useRef<HTMLCanvasElement>(null);
  const motion = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<GraphRenderer>(null);
  const { setViewport, getViewport, zoomIn, zoomOut } = useReactFlow();
  const hasMoved = useRef(false);
  const { isDark } = useTheme();
  const theme = isDark ? darkTheme : lightTheme;
  const [cells, setCells] = useState("");
  const [tooltip, setTooltip] = useState<Hover & { x: number; y: number }>();
  const model = useMemo(() => buildModel(data, measureText), [data]);
  const metricsById = useMemo(
    () => new Map(metrics?.map((metric) => [metric.node_id, metric])),
    [metrics]
  );
  const activeEdges = useMemo(
    () => animate && metrics ? getActiveEdges(model, metrics) : NO_EDGES,
    [model, metrics, animate]
  );

  const updateView = useCallback(({ x, y, zoom }: Viewport) => {
    renderer.current?.setView({ x, y, zoom });
    setCells(
      zoom < CARD_ZOOM ? "" : [
        Math.floor(-x / zoom / CELL_WIDTH) - 1,
        Math.floor(-y / zoom / CELL_HEIGHT) - 1,
        Math.ceil((width - x) / zoom / CELL_WIDTH) + 1,
        Math.ceil((height - y) / zoom / CELL_HEIGHT) + 1,
      ].join()
    );
  }, [width, height]);
  useOnViewportChange({ onChange: updateView });

  useEffect(() => {
    renderer.current = new GraphRenderer(
      still.current!,
      motion.current!,
      model
    );
    return () => renderer.current!.destroy();
  }, [model]);
  useEffect(() => renderer.current!.setTheme(theme), [model, theme]);
  useEffect(() => updateView(getViewport()), [model, updateView, getViewport]);
  useEffect(() => renderer.current!.setSize(width, height), [
    model,
    width,
    height,
  ]);
  useEffect(() => renderer.current!.setStatuses(statuses), [model, statuses]);
  useEffect(() => renderer.current!.setActiveEdges(activeEdges), [
    model,
    activeEdges,
  ]);

  const showOverview = useCallback((duration = 0, covered = NO_INSETS) => {
    if (model.nodes.length === 0) return;
    hasMoved.current = false;
    setViewport(
      getOverview(model, width - covered.right, height - covered.bottom),
      { duration }
    );
  }, [model, width, height, setViewport]);

  const shownModel = useRef<GraphModel>(null);
  useEffect(() => {
    if (shownModel.current === model && hasMoved.current) return;
    shownModel.current = model;
    showOverview();
  }, [model, showOverview]);

  useEffect(() => {
    const node = focus && model.byId.get(focus.id);
    if (!node) return;
    hasMoved.current = true;
    const zoom = Math.max(getViewport().zoom, 1);
    setViewport(
      {
        x: (width - insets.right) / 2 - node.x * zoom,
        y: (height - insets.bottom) / 2 - node.y * zoom,
        zoom,
      },
      { duration: 600 }
    );
    // only a new focus moves the graph, not a resize
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, focus]);

  const cards = useMemo(() => {
    if (!cells) return [];
    const [x1, y1, x2, y2] = cells.split(",").map(Number);
    const area: Bounds = {
      x1: x1 * CELL_WIDTH,
      y1: y1 * CELL_HEIGHT,
      x2: x2 * CELL_WIDTH,
      y2: y2 * CELL_HEIGHT,
    };
    return model.nodes
      .filter(({ x, y, width, height }) =>
        x + width / 2 > area.x1 && x - width / 2 < area.x2
        && y + height / 2 > area.y1 && y - height / 2 < area.y2
      )
      .map((node): CardNode => ({
        id: node.id,
        type: "card",
        position: { x: node.x, y: node.y },
        width: node.width,
        height: node.height,
        selected: node.id === selectedId,
        data: {
          node,
          status: statuses.get(node.id),
          metrics: formatMetrics(metricsById.get(node.id)),
        },
      }));
  }, [model, cells, statuses, metricsById, selectedId]);

  const hitTest = (event: MouseEvent<HTMLDivElement>) => {
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;
    return { ...renderer.current!.hitTest(x, y), x, y };
  };

  const hovered = tooltip?.node;
  const hoveredStatus = hovered && statuses.get(hovered.id);

  return (
    <div
      className={style.graph}
      style={{ width, height }}
      onMouseMove={(event) => {
        const hover = hitTest(event);
        renderer.current!.setHover(hover);
        setTooltip(hover.node && hover);
        event.currentTarget.style.cursor = hover.node ? "pointer" : "";
      }}
      onMouseLeave={() => {
        renderer.current!.setHover({});
        setTooltip(undefined);
      }}
      onClick={(event) => {
        const { node } = hitTest(event);
        if (node) onSelect(node.id);
      }}
    >
      <canvas ref={still} className={style.canvas} data-testid="graph-canvas" />
      <canvas ref={motion} className={style.canvas} />
      <ReactFlow
        forceColorMode={isDark ? "dark" : "light"}
        className={style.flow}
        nodes={cards}
        nodeTypes={nodeTypes}
        nodeOrigin={[0.5, 0.5]}
        minZoom={MIN_ZOOM}
        maxZoom={3}
        nodesDraggable={false}
        nodesConnectable={false}
        onNodeClick={(_, card) => onSelect(card.id)}
        onMoveStart={(event) => {
          if (event) hasMoved.current = true;
        }}
        attributionPosition="bottom-center"
      />
      {hovered && (
        <div
          className={style.tooltip}
          data-testid="graph-tooltip"
          style={{
            left: Math.max(
              8,
              Math.min(tooltip.x + 14, width - hovered.width - 24)
            ),
            top: tooltip.y + 16,
          }}
        >
          <NodeIcon type={hovered.type} />
          <div>
            <div className={style.name}>{hovered.label}</div>
            <div className={style.metrics}>
              {hovered.pipelines.join(", ")}
              {hoveredStatus && hoveredStatus !== "running" && (
                <span className={style[hoveredStatus]}>
                  {hovered.pipelines.length > 0 && " · "}
                  {hoveredStatus}
                </span>
              )}
              <div>
                <Metrics metrics={formatMetrics(metricsById.get(hovered.id))} />
              </div>
            </div>
          </div>
        </div>
      )}
      <div
        className={style.controls}
        onClick={(event) => event.stopPropagation()}
        onMouseMove={(event) => event.stopPropagation()}
      >
        <Button
          type="text"
          aria-label="Zoom in"
          icon={<PlusOutlined />}
          onClick={() => {
            hasMoved.current = true;
            zoomIn({ duration: 200 });
          }}
        />
        <Button
          type="text"
          aria-label="Zoom out"
          icon={<MinusOutlined />}
          onClick={() => {
            hasMoved.current = true;
            zoomOut({ duration: 200 });
          }}
        />
        <Button
          type="text"
          aria-label="Show whole graph"
          icon={<ExpandOutlined />}
          onClick={() => showOverview(400, insets)}
        />
      </div>
    </div>
  );
};

const GraphVisualization = (props: GraphVisualizationProps) => (
  <ReactFlowProvider>
    <Flow {...props} />
  </ReactFlowProvider>
);

export default GraphVisualization;
