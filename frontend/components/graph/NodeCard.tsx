import type { Node, NodeProps } from "@xyflow/react";
import { memo } from "react";
import NodeIcon from "../NodeIcon";
import style from "./graph.module.css";
import type { AppStatus, GraphNode, MetricText } from "./model";

export type CardNode = Node<
  { node: GraphNode; status?: AppStatus; metrics: MetricText[] },
  "card"
>;

export const Metrics = ({ metrics }: { metrics: MetricText[] }) => (
  <>
    {metrics.map(({ text, warning }, index) => (
      <span key={text}>
        {index > 0 && " · "}
        <span className={warning ? style.warning : undefined}>{text}</span>
      </span>
    ))}
  </>
);

const NodeCard = ({ data, selected }: NodeProps<CardNode>) => {
  const { node, status, metrics } = data;
  return (
    <div
      data-testid="graph-node"
      data-type={node.type}
      data-status={status}
      className={`${style.card} ${selected ? style.selected : ""}`}
    >
      <NodeIcon type={node.type} />
      <div>
        <div className={style.name}>{node.label}</div>
        <div className={style.metrics}>
          <Metrics metrics={metrics} />
        </div>
      </div>
      {status && status !== "running" && (
        <span className={style.badge}>{status}</span>
      )}
    </div>
  );
};

export default memo(NodeCard);
