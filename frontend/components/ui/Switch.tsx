import { Switch as Base } from "@base-ui/react/switch";
import style from "./Switch.module.css";

const Switch = (props: Base.Root.Props) => (
  <Base.Root className={style.switch} {...props}>
    <Base.Thumb className={style.thumb} />
  </Base.Root>
);

export default Switch;
