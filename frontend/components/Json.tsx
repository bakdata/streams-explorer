import { ChevronRight } from "lucide-react";
import { useState } from "react";
import CopyButton from "./CopyButton";
import style from "./Json.module.css";

interface EntryProps {
  name?: string;
  value: unknown;
  depth: number;
  isLast: boolean;
}

const Entry = ({ name, value, depth, isLast }: EntryProps) => {
  const [isOpen, setIsOpen] = useState(true);
  const isObject = typeof value === "object" && value !== null;
  const isArray = Array.isArray(value);
  const children = isObject ? Object.entries(value) : [];
  const [start, end] = isArray ? ["[", "]"] : ["{", "}"];
  const comma = isLast ? "" : ",";
  const indent = { paddingLeft: 24 + depth * 16 };
  const key = name !== undefined && <>{JSON.stringify(name)}:{" "}</>;

  if (children.length === 0) {
    return (
      <div className={style.row} style={indent} data-testid="json-row">
        {key}
        <span className={style[typeof value]}>
          {isObject ? start + end : JSON.stringify(value)}
        </span>
        {comma}
        <CopyButton
          className={style.copy}
          label="Copy value"
          text={typeof value === "string" ? value : JSON.stringify(value)}
        />
      </div>
    );
  }
  return (
    <>
      <div className={style.row} style={indent} data-testid="json-row">
        <button
          type="button"
          className={style.toggle}
          style={{ left: 4 + depth * 16 }}
          aria-expanded={isOpen}
          aria-label={`Toggle ${name ?? "all"}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          <ChevronRight size={12} />
        </button>
        {key}
        {isOpen ? start : `${start}…${end}${comma}`}
        <CopyButton
          className={style.copy}
          label="Copy value"
          text={JSON.stringify(value, null, 2)}
        />
      </div>
      {isOpen && (
        <>
          {children.map(([childName, child], index) => (
            <Entry
              key={childName}
              name={isArray ? undefined : childName}
              value={child}
              depth={depth + 1}
              isLast={index === children.length - 1}
            />
          ))}
          <div className={style.row} style={indent}>{end}{comma}</div>
        </>
      )}
    </>
  );
};

const Json = ({ value }: { value: unknown }) => (
  <div className={style.json}>
    <Entry value={value} depth={0} isLast />
  </div>
);

export default Json;
