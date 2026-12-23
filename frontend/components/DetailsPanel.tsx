import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { RefObject } from "react";
import { useState } from "react";
import type { Metric, Node } from "../lib/api/model";
import Details from "./Details";
import style from "./DetailsPanel.module.css";
import type { AppStatus } from "./graph/model";
import { formatMetrics } from "./graph/model";
import NodeIcon from "./NodeIcon";
import button from "./ui/Button.module.css";

const TYPE_NAMES: Record<string, string> = {
  "streaming-app": "Streaming app",
  topic: "Topic",
  "error-topic": "Error topic",
  connector: "Connector",
};

interface ContentProps {
  node: Node;
  status: AppStatus | undefined;
  metric: Metric | undefined;
}

const Content = ({ node, status, metric }: ContentProps) => {
  const metrics = formatMetrics(metric);
  const pipelines = node.pipelines ?? [];
  return (
    <>
      <header className={style.header}>
        <NodeIcon type={node.node_type} size={36} status={status} />
        <div className={style.heading}>
          <Dialog.Title>{node.label}</Dialog.Title>
          <p>
            {[TYPE_NAMES[node.node_type] ?? node.node_type, ...pipelines]
              .join(" · ")}
          </p>
        </div>
        <Dialog.Close
          className={`${button.button} ${button.icon}`}
          aria-label="Close details"
        >
          <X size={16} />
        </Dialog.Close>
      </header>
      {(status || metrics.length > 0) && (
        <dl className={style.stats}>
          {status && (
            <div data-status={status}>
              <dt>Status</dt>
              <dd>{status}</dd>
            </div>
          )}
          {metrics.map(({ name, value, warning }) => (
            <div key={name} data-warning={warning}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className={style.body}>
        <Details key={node.id} nodeId={node.id} />
      </div>
    </>
  );
};

interface DetailsPanelProps {
  container: RefObject<HTMLElement | null>;
  content: ContentProps | undefined;
  onClose: () => void;
}

const DetailsPanel = ({ container, content, onClose }: DetailsPanelProps) => {
  const [shown, setShown] = useState(content);
  if (content && content !== shown) setShown(content);

  return (
    <Dialog.Root
      open={!!content}
      onOpenChange={(open) => !open && onClose()}
      modal={false}
      disablePointerDismissal
    >
      <Dialog.Portal container={container}>
        <Dialog.Popup
          className={style.panel}
          data-testid="details"
          initialFocus={false}
          finalFocus={false}
        >
          {shown && <Content {...shown} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default DetailsPanel;
