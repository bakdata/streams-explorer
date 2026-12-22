import { ReloadOutlined } from "@ant-design/icons";
import { Button, Select, Tooltip } from "antd";
import type { Node } from "../lib/api/model";
import type { AppStatus } from "./graph/model";
import style from "./Header.module.css";
import Search from "./Search";
import type { SettingsProps } from "./Settings";
import Settings from "./Settings";

const ALL_PIPELINES = "";
const STATUSES: AppStatus[] = ["running", "paused", "failed"];

interface HeaderProps {
  pipelines: string[];
  pipeline: string | undefined;
  onPipelineChange: (pipeline: string | undefined) => void;
  nodes: Node[];
  statuses: ReadonlyMap<string, AppStatus>;
  focusedId: string | undefined;
  onFocus: (id: string) => void;
  onUpdate: () => void;
  isUpdating: boolean;
  isFetchingMetrics: boolean;
  settings: SettingsProps;
}

const Logo = () => (
  <svg className={style.logo} viewBox="0 0 28 28" aria-hidden="true">
    <path d="M7 14h5c4 0 3-6 8-6M12 14c4 0 3 6 8 6" />
    <circle cx="7" cy="14" r="3" />
    <circle cx="21" cy="8" r="3" />
    <circle cx="21" cy="20" r="3" />
  </svg>
);

const Header = ({
  pipelines,
  pipeline,
  onPipelineChange,
  nodes,
  statuses,
  focusedId,
  onFocus,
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
      <Select
        className={style.pipeline}
        data-testid="pipeline-select"
        aria-label="Pipeline"
        value={pipeline ?? ALL_PIPELINES}
        onChange={(name) => onPipelineChange(name || undefined)}
        showSearch
        popupMatchSelectWidth={false}
        options={[
          { value: ALL_PIPELINES, label: "All pipelines" },
          ...pipelines.map((name) => ({ value: name, label: name })),
        ]}
      />
      <Search nodes={nodes} focusedId={focusedId} onSelect={onFocus} />
      <div className={style.actions}>
        {STATUSES.map((status) => {
          const count = byStatus.get(status)?.length ?? 0;
          return (
            <Tooltip key={status} title={`Go to the next ${status} app`}>
              <button
                type="button"
                className={style.count}
                data-status={status}
                data-testid={`count-${status}`}
                aria-label={`${count} ${status}`}
                disabled={count === 0}
                onClick={() => focusNext(status)}
              >
                {count}
                <span>{status}</span>
              </button>
            </Tooltip>
          );
        })}
        <Tooltip title="Update graph">
          <Button
            type="text"
            aria-label="Update graph"
            icon={<ReloadOutlined spin={isUpdating} />}
            disabled={isUpdating}
            onClick={onUpdate}
          />
        </Tooltip>
        <Settings {...settings} />
      </div>
      {isFetchingMetrics && (
        <div className={style.progress} data-testid="metrics-progress" />
      )}
    </header>
  );
};

export default Header;
