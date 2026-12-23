import type { ComponentProps } from "react";
import style from "./Button.module.css";
import Tooltip from "./Tooltip";

interface IconButtonProps extends ComponentProps<"button"> {
  label: string;
  side?: "bottom" | "left";
}

const IconButton = (
  { label, side, className = "", ...props }: IconButtonProps
) => (
  <Tooltip label={label} side={side}>
    <button
      type="button"
      aria-label={label}
      className={`${style.button} ${style.icon} ${className}`}
      {...props}
    />
  </Tooltip>
);

export default IconButton;
