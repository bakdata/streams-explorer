import type { AppStatus } from "./graph/model";
import style from "./StatusIcon.module.css";

const glyphs: Record<AppStatus, string> = {
  running: "M3.5 6.2 5.3 8l3.2-3.8",
  paused: "M4.5 4v4M7.5 4v4",
  failed: "M6 3.2v3.3M6 8.7v.01",
};

const StatusIcon = ({ status }: { status: AppStatus }) => (
  <svg
    className={style.status}
    data-status={status}
    width="12"
    height="12"
    viewBox="0 0 12 12"
    aria-hidden="true"
  >
    <circle cx="6" cy="6" r="6" />
    <path d={glyphs[status]} />
  </svg>
);

export default StatusIcon;
