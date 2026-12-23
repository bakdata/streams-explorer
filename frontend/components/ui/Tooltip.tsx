import { Tooltip as Base } from "@base-ui/react/tooltip";
import type { ReactElement } from "react";
import style from "./Popup.module.css";

interface TooltipProps {
  label: string;
  side?: "bottom" | "left";
  children: ReactElement;
}

const Tooltip = ({ label, side = "bottom", children }: TooltipProps) => (
  <Base.Root>
    <Base.Trigger render={children} />
    <Base.Portal>
      <Base.Positioner
        className={style.positioner}
        side={side}
        sideOffset={6}
        collisionPadding={12}
      >
        <Base.Popup className={style.tooltip}>{label}</Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);

export default Tooltip;
