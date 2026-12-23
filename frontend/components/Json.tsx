import ReactJson from "@microlink/react-json-view";
import { useTheme } from "../lib/theme";
import style from "./Details.module.css";

const Json = ({ value }: { value: object }) => {
  const { isDark } = useTheme();
  return (
    <div className={style.json}>
      <ReactJson
        name={false}
        src={value}
        theme={isDark ? "ocean" : "rjv-default"}
        style={{ background: "none", fontFamily: "var(--font-mono)" }}
        displayDataTypes={false}
        displayObjectSize={false}
      />
    </div>
  );
};

export default Json;
