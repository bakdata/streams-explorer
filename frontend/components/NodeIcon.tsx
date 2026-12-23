import type { SyntheticEvent } from "react";
import type { AppStatus } from "./graph/model";
import style from "./NodeIcon.module.css";
import StatusIcon from "./StatusIcon";

const FALLBACK = "unknown.svg";

const showFallback = ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
  if (currentTarget.getAttribute("src") !== FALLBACK) {
    currentTarget.src = FALLBACK;
  }
};

interface NodeIconProps {
  type: string;
  size: number;
  status?: AppStatus;
}

const NodeIcon = ({ type, size, status }: NodeIconProps) => (
  <span className={style.icon}>
    <img
      key={type}
      src={`${type}.svg`}
      onError={showFallback}
      alt=""
      width={size}
      height={size}
      data-testid="node-icon"
    />
    {status && <StatusIcon status={status} />}
  </span>
);

export default NodeIcon;
