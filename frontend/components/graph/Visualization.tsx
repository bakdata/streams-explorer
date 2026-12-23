import type { Viewport } from "@xyflow/react";
import {
  ReactFlow,
  ReactFlowProvider,
  useOnViewportChange,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { message } from "antd";
import type { MouseEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Graph, Metric } from "../../lib/api/model";
import style from "./graph.module.css";
import type { Hover } from "./GraphRenderer";
import { CARD_ZOOM, GraphRenderer } from "./GraphRenderer";
import type { Bounds, GraphModel } from "./model";
import { buildModel, formatMetrics, getActiveEdges, getBounds } from "./model";
import type Node from "./Node";
import type { CardNode } from "./NodeCard";
import NodeCard, { Metrics } from "./NodeCard";
import { lightTheme } from "./theme";
import { useAppStatuses } from "./useAppStatuses";

const nodeTypes = { card: NodeCard };
const MIN_ZOOM = 0.01;
const CELL_WIDTH = 600;
const CELL_HEIGHT = 400;
const PADDING = 40;
const LABEL_SPACE = 160;
const DETAILS_HEIGHT = 150;
const NO_EDGES: ReadonlySet<string> = new Set();

interface GraphVisualizationProps {
  data: Graph;
  metrics: Metric[] | null;
  onClickNode: (node: Node) => void;
  width: number;
  height: number;
  focusedNode: Node | undefined;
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
  const paddingX = hasLabels ? LABEL_SPACE : PADDING;
  const zoom = Math.max(
    MIN_ZOOM,
    Math.min(
      1,
      (width - 2 * paddingX) / (x2 - x1),
      (height - DETAILS_HEIGHT - 2 * PADDING) / (y2 - y1)
    )
  );
  return {
    x: width / 2 - ((x1 + x2) / 2) * zoom,
    y: (height - DETAILS_HEIGHT) / 2 - ((y1 + y2) / 2) * zoom,
    zoom,
  };
}

const Flow = ({
  data,
  metrics,
  onClickNode,
  width,
  height,
  focusedNode,
  animate,
}: GraphVisualizationProps) => {
  const still = useRef<HTMLCanvasElement>(null);
  const motion = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<GraphRenderer>(null);
  const { setCenter, setViewport, getViewport, getZoom } = useReactFlow();
  const [cells, setCells] = useState("");
  const [selected, setSelected] = useState<string>();
  const [tooltip, setTooltip] = useState<Hover & { x: number; y: number }>();
  const statuses = useAppStatuses();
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
      model,
      lightTheme
    );
    return () => renderer.current!.destroy();
  }, [model]);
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

  useEffect(() => {
    if (model.nodes.length > 0) {
      setViewport(getOverview(model, width, height));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, setViewport]);

  useEffect(() => {
    if (!focusedNode) return;
    const node = model.byId.get(focusedNode.id);
    if (!node) {
      message.error(`Node "${focusedNode.id}" doesn't exist`, 5);
      return;
    }
    setSelected(node.id);
    setCenter(node.x, node.y, { zoom: Math.max(getZoom(), 1), duration: 800 });
  }, [model, focusedNode, setCenter, getZoom]);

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
        selected: node.id === selected,
        data: {
          node,
          status: statuses.get(node.id),
          metrics: formatMetrics(metricsById.get(node.id)),
        },
      }));
  }, [model, cells, statuses, metricsById, selected]);

  const hitTest = (event: MouseEvent<HTMLDivElement>) => {
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - left;
    const y = event.clientY - top;
    return { ...renderer.current!.hitTest(x, y), x, y };
  };

  const select = (node: Node) => {
    setSelected(node.id);
    onClickNode({ id: node.id, label: node.label });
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
        if (node) select(node);
      }}
    >
      <canvas ref={still} className={style.canvas} data-testid="graph-canvas" />
      <canvas ref={motion} className={style.canvas} />
      <ReactFlow
        forceColorMode="light"
        nodes={cards}
        nodeTypes={nodeTypes}
        nodeOrigin={[0.5, 0.5]}
        minZoom={MIN_ZOOM}
        maxZoom={3}
        nodesDraggable={false}
        nodesConnectable={false}
        onNodeClick={(_, card) => select(card.data.node)}
      />
      {hovered && (
        <div
          className={style.tooltip}
          data-testid="graph-tooltip"
          style={{
            left: Math.min(tooltip.x + 14, width - 340),
            top: tooltip.y + 16,
          }}
        >
          <img src={`${hovered.type}.svg`} alt="" />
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
    </div>
  );
};

const GraphVisualization = (props: GraphVisualizationProps) => (
  <ReactFlowProvider>
    <Flow {...props} />
  </ReactFlowProvider>
);

export default GraphVisualization;
