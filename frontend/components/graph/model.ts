import { millify } from "millify";
import type { Graph, Metric, Node } from "../../lib/api/model";

export type AppStatus = "running" | "paused" | "failed";

export interface AppState {
  id: string;
  state: string;
  replicas: (number | null)[];
}

export interface GraphNode {
  id: string;
  label: string;
  type: string;
  pipelines: string[];
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GraphEdge {
  id: string;
  source: GraphNode;
  target: GraphNode;
}

export interface GraphModel {
  nodes: GraphNode[];
  edges: GraphEdge[];
  byId: Map<string, GraphNode>;
}

export interface Bounds {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export type MeasureText = (text: string, font: string) => number;

export const FONT_FAMILY =
  'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const LABEL_FONT = `600 12.5px ${FONT_FAMILY}`;
const CARD_PADDING = 62;
const MIN_WIDTH = 130;
const MIN_WIDTH_WITH_METRICS = 280;
const HIGH_LAG = 1000;

export const isApp = (type: string) => type === "streaming-app";
const isTopic = (type: string) => type === "topic" || type === "error-topic";
const hasMetrics = (type: string) =>
  isApp(type) || isTopic(type) || type === "connector";

export function buildModel(graph: Graph, measure: MeasureText): GraphModel {
  const nodes = graph.nodes.map((node: Node): GraphNode => ({
    id: node.id,
    label: node.label,
    type: node.node_type,
    pipelines: node.pipelines ?? [],
    x: node.x ?? 0,
    y: node.y ?? 0,
    width: Math.max(
      hasMetrics(node.node_type) ? MIN_WIDTH_WITH_METRICS : MIN_WIDTH,
      Math.ceil(measure(node.label, LABEL_FONT)) + CARD_PADDING
    ),
    height: isApp(node.node_type) ? 52 : 44,
  }));
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges = graph.edges.flatMap(({ source, target }) => {
    const from = byId.get(source);
    const to = byId.get(target);
    return from && to
      ? [{ id: `${source}->${target}`, source: from, target: to }]
      : [];
  });
  return { nodes, edges, byId };
}

export function getBounds(nodes: GraphNode[]): Bounds {
  const bounds = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const node of nodes) {
    bounds.x1 = Math.min(bounds.x1, node.x - node.width / 2);
    bounds.x2 = Math.max(bounds.x2, node.x + node.width / 2);
    bounds.y1 = Math.min(bounds.y1, node.y - node.height / 2);
    bounds.y2 = Math.max(bounds.y2, node.y + node.height / 2);
  }
  return bounds;
}

export function getStatus({ state, replicas }: AppState): AppStatus {
  if (state === "Failed" || state === "BackOff") return "failed";
  return replicas[0] ? "running" : "paused";
}

const formatNumber = (value: number) =>
  value < 1e6 ? value.toLocaleString("en") : millify(value);

export interface MetricText {
  text: string;
  warning?: boolean;
}

export function formatMetrics(metric: Metric | undefined): MetricText[] {
  if (!metric) return [];
  const texts: MetricText[] = [];
  const add = (
    value: number | null | undefined,
    format: (value: number) => string,
    warning = false
  ) => {
    if (typeof value === "number") texts.push({ text: format(value), warning });
  };
  add(
    metric.replicas,
    (total) =>
      `${
        typeof metric.replicas_available === "number"
          ? `${metric.replicas_available}/`
          : ""
      }${total} replicas`
  );
  add(metric.connector_tasks, (n) => `${n} ${n === 1 ? "task" : "tasks"}`);
  add(metric.messages_in, (n) => `in ${formatNumber(n)}/s`);
  add(metric.messages_out, (n) => `out ${formatNumber(n)}/s`);
  add(metric.topic_size, (n) => `size ${formatNumber(n)}`);
  add(metric.consumer_read_rate, (n) => `read ${formatNumber(n)}/s`);
  add(
    metric.consumer_lag,
    (n) => `lag ${formatNumber(n)}`,
    (metric.consumer_lag ?? 0) > HIGH_LAG
  );
  return texts;
}

export function getActiveEdges(
  { edges, byId }: GraphModel,
  metrics: Metric[]
): Set<string> {
  const active = new Set<string>();
  const set = (edge: GraphEdge, isActive: boolean) => {
    if (isActive) active.add(edge.id);
    else active.delete(edge.id);
  };
  const incoming = Map.groupBy(edges, ({ target }) => target.id);
  const outgoing = Map.groupBy(edges, ({ source }) => source.id);
  const stopped: GraphEdge[] = [];

  for (const metric of metrics) {
    const node = byId.get(metric.node_id);
    if (!node) continue;
    const inputs = incoming.get(node.id) ?? [];
    const outputs = outgoing.get(node.id) ?? [];
    if (isTopic(node.type)) {
      inputs.forEach((edge) => set(edge, !!metric.messages_in));
      outputs.forEach((edge) => set(edge, !!metric.messages_out));
    } else if (metric.replicas === 0) {
      stopped.push(...inputs, ...outputs);
    } else if (isApp(node.type) && metric.consumer_read_rate === 0) {
      inputs.forEach((edge) => set(edge, false));
    } else if (node.type === "connector") {
      const isActive = !!metric.consumer_read_rate
        && metric.connector_tasks !== 0;
      [...inputs, ...outputs].forEach((edge) => set(edge, isActive));
    }
  }
  stopped.forEach((edge) => set(edge, false));
  return active;
}
