import type { Bounds, GraphModel, GraphNode, MeasureText } from "./model";
import { FONT_FAMILY, getBounds } from "./model";

export const NAME_FONT = `600 13px ${FONT_FAMILY}`;
export const COUNT_FONT = `600 11.5px ${FONT_FAMILY}`;
const HEIGHT = 20;
const GAP = 8;
const FAILED_COST = 40;

interface Pipeline {
  name: string;
  nodes: GraphNode[];
  start: GraphNode;
  bounds: Bounds;
  isDownstream: boolean;
}

export interface PipelineLabel {
  name: string;
  nameWidth: number;
  count: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

type Rect = Pick<PipelineLabel, "x" | "y" | "width" | "height">;

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width
  && a.x + a.width > b.x
  && a.y < b.y + b.height
  && a.y + a.height > b.y;

export function getPipelines({ nodes, edges }: GraphModel): Pipeline[] {
  const names = new Set(nodes.flatMap(({ pipelines }) => pipelines));
  if (names.size < 2) return [];
  const incoming = Map.groupBy(edges, ({ target }) => target.id);
  const leftmost = (nodes: GraphNode[]) =>
    nodes.reduce((first, node) => (node.x < first.x ? node : first));
  return [...names].map((name) => {
    const members = nodes.filter(({ pipelines }) => pipelines.includes(name));
    const exclusive = members.filter(({ pipelines }) => pipelines.length === 1);
    const own = exclusive.length > 0 ? exclusive : members;
    return {
      name,
      nodes: members,
      start: leftmost(own),
      bounds: getBounds(own),
      isDownstream: (incoming.get(leftmost(members).id) ?? []).some(
        ({ source }) =>
          source.pipelines.length > 0 && !source.pipelines.includes(name)
      ),
    };
  });
}

/** Positions are in screen pixels, relative to the origin of the graph. */
export function placeLabels(
  pipelines: Pipeline[],
  nodes: GraphNode[],
  failed: Set<string>,
  zoom: number,
  measure: MeasureText
): PipelineLabel[] {
  const placed: PipelineLabel[] = [];
  const failures = new Map(
    pipelines.map((pipeline) => [
      pipeline.name,
      pipeline.nodes.filter(({ id }) => failed.has(id)).length,
    ])
  );
  const byImportance = pipelines.toSorted((a, b) =>
    Number(failures.get(b.name)! > 0) - Number(failures.get(a.name)! > 0)
    || b.nodes.length - a.nodes.length
  );

  const cost = (rect: Rect) => {
    let sum = 0;
    for (const node of nodes) {
      const x = node.x * zoom;
      const y = node.y * zoom;
      const isFailed = failed.has(node.id);
      const marginX = isFailed ? 11 : (node.width / 2) * zoom;
      const marginY = isFailed ? 11 : (node.height / 2) * zoom;
      if (
        x > rect.x - marginX
        && x < rect.x + rect.width + marginX
        && y > rect.y - marginY
        && y < rect.y + rect.height + marginY
      ) {
        sum += isFailed ? FAILED_COST : 1;
      }
    }
    return sum;
  };

  for (const { name, start, bounds, isDownstream } of byImportance) {
    const count = failures.get(name) ? `${failures.get(name)} failed` : "";
    const nameWidth = measure(name, NAME_FONT);
    const width = nameWidth + 14
      + (count ? measure(count, COUNT_FONT) + 8 : 0);
    const x1 = bounds.x1 * zoom;
    const center = ((bounds.x1 + bounds.x2) / 2) * zoom - width / 2;
    const above = bounds.y1 * zoom - HEIGHT - GAP;
    const below = bounds.y2 * zoom + GAP;
    const left = x1 - width - GAP;
    const middle = start.y * zoom - HEIGHT / 2;
    const candidates = isDownstream
      ? [
        [x1, above],
        [center, above],
        [x1, below],
        [center, below],
        [
          bounds.x2 * zoom + GAP,
          ((bounds.y1 + bounds.y2) / 2) * zoom - HEIGHT / 2,
        ],
      ]
      : [0, -0.5, 0.5, -1, 1].map((shift) => [left, middle + shift * HEIGHT]);

    let best: Rect | undefined;
    let bestCost = Infinity;
    candidates.forEach(([x, y], preference) => {
      const rect = { x, y, width, height: HEIGHT };
      if (placed.some((label) => overlaps(rect, label))) return;
      const rectCost = cost(rect) + preference / 2;
      if (rectCost < bestCost) {
        best = rect;
        bestCost = rectCost;
      }
    });
    if (best) placed.push({ ...best, name, nameWidth, count });
  }
  return placed;
}
