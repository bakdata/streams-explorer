import { CloseOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { Metric, Node } from "../lib/api/model";
import Details from "./Details";
import style from "./DetailsPanel.module.css";
import type { AppStatus } from "./graph/model";
import { formatMetrics } from "./graph/model";
import { Metrics } from "./graph/NodeCard";
import NodeIcon from "./NodeIcon";

const TYPE_NAMES: Record<string, string> = {
  "streaming-app": "Streaming app",
  topic: "Topic",
  "error-topic": "Error topic",
  connector: "Connector",
};

interface DetailsPanelProps {
  node: Node;
  status: AppStatus | undefined;
  metric: Metric | undefined;
  onClose: () => void;
}

const DetailsPanel = ({ node, status, metric, onClose }: DetailsPanelProps) => {
  const metrics = formatMetrics(metric);
  return (
    <aside
      className={style.panel}
      data-testid="details"
      aria-label={`Details of ${node.label}`}
    >
      <header className={style.header}>
        <NodeIcon type={node.node_type} size={32} />
        <div className={style.heading}>
          <h2>{node.label}</h2>
          <p>
            {TYPE_NAMES[node.node_type] ?? node.node_type}
            {node.pipelines && node.pipelines.length > 0
              && ` · ${node.pipelines.join(", ")}`}
          </p>
        </div>
        <Button
          type="text"
          aria-label="Close details"
          icon={<CloseOutlined />}
          onClick={onClose}
        />
      </header>
      <div className={style.body}>
        {(status || metrics.length > 0) && (
          <p className={style.metrics}>
            {status && (
              <span className={style.status} data-status={status}>
                {status}
              </span>
            )}
            <span>
              <Metrics metrics={metrics} />
            </span>
          </p>
        )}
        <Details key={node.id} nodeId={node.id} />
      </div>
    </aside>
  );
};

export default DetailsPanel;
