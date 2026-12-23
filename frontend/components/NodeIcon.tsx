import type { SyntheticEvent } from "react";
import style from "./NodeIcon.module.css";

const FALLBACK = "unknown.svg";

const showFallback = ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
  if (currentTarget.getAttribute("src") !== FALLBACK) {
    currentTarget.src = FALLBACK;
  }
};

const NodeIcon = ({ type, size = 24 }: { type: string; size?: number }) => (
  <img
    key={type}
    className={style.icon}
    src={`${type}.svg`}
    onError={showFallback}
    alt=""
    width={size}
    height={size}
    data-testid="node-icon"
  />
);

export default NodeIcon;
