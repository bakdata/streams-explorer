import { RefreshCw } from "lucide-react";
import type { Node } from "../lib/api/model";
import type { AppStatus } from "./graph/model";
import style from "./Header.module.css";
import Logo from "./Logo";
import PipelineSelect from "./PipelineSelect";
import Search from "./Search";
import type { SettingsProps } from "./Settings";
import Settings from "./Settings";
import StatusIcon from "./StatusIcon";
import button from "./ui/Button.module.css";
import IconButton from "./ui/IconButton";
import Tooltip from "./ui/Tooltip";

const STATUSES: AppStatus[] = ["running", "paused", "failed"];

interface HeaderProps {
  pipelines: string[];
  pipeline: string | undefined;
  onPipelineChange: (pipeline: string | undefined) => void;
  nodes: Node[];
  statuses: ReadonlyMap<string, AppStatus>;
  focusedId: string | undefined;
  onFocus: (id: string | undefined) => void;
  isLoading: boolean;
  onUpdate: () => void;
  isUpdating: boolean;
  isFetchingMetrics: boolean;
  settings: SettingsProps;
}

const Header = ({
  pipelines,
  pipeline,
  onPipelineChange,
  nodes,
  statuses,
  focusedId,
  onFocus,
  isLoading,
  onUpdate,
  isUpdating,
  isFetchingMetrics,
  settings,
}: HeaderProps) => {
  const byStatus = Map.groupBy(nodes, ({ id }) => statuses.get(id));

  const focusNext = (status: AppStatus) => {
    const matches = byStatus.get(status) ?? [];
    const current = matches.findIndex(({ id }) => id === focusedId);
    const next = matches[(current + 1) % matches.length];
    if (next) onFocus(next.id);
  };

  return (
    <header className={style.header}>
      <div className={style.brand}>
        <Logo />
        <span className={style.title}>Streams Explorer</span>
      </div>
      <PipelineSelect
        pipelines={pipelines}
        value={pipeline}
        onChange={onPipelineChange}
      />
      <Search
        nodes={nodes}
        statuses={statuses}
        focusedId={focusedId}
        onChange={onFocus}
      />
      <div className={style.actions}>
        {STATUSES.map((status) => {
          const count = byStatus.get(status)?.length ?? 0;
          return (
            <Tooltip key={status} label={`Go to the next ${status} app`}>
              <button
                type="button"
                className={`${button.button} ${style.count}`}
                data-status={status}
                data-testid={`count-${status}`}
                aria-label={isLoading ? status : `${count} ${status}`}
                disabled={count === 0}
                onClick={() => focusNext(status)}
              >
                <StatusIcon status={status} />
                {isLoading ? "–" : count}
                <span>{status}</span>
              </button>
            </Tooltip>
          );
        })}
        <IconButton
          label="Update graph"
          disabled={isUpdating}
          onClick={onUpdate}
        >
          <RefreshCw
            size={16}
            className={isUpdating ? style.updating : undefined}
          />
        </IconButton>
        <Settings {...settings} />
      </div>
      {isFetchingMetrics && (
        <div className={style.progress} data-testid="metrics-progress" />
      )}
    </header>
  );
};

export default Header;
