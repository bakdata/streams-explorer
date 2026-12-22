import { SearchOutlined } from "@ant-design/icons";
import { AutoComplete, Input } from "antd";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useState } from "react";
import type { Node } from "../lib/api/model";
import NodeIcon from "./NodeIcon";
import style from "./Search.module.css";

const CHARACTER_WIDTH = 8;
const OPTION_PADDING = 64;

interface SearchProps {
  nodes: Node[];
  focusedId: string | undefined;
  onSelect: (id: string) => void;
}

const Search = ({ nodes, focusedId, onSelect }: SearchProps) => {
  const [text, setText] = useState("");
  const focusedLabel = nodes.find(({ id }) => id === focusedId)?.label ?? "";

  useEffect(() => setText(focusedLabel), [focusedId, focusedLabel]);

  const options = useMemo(
    () => nodes.map((node) => ({ value: node.id, label: node.label, node })),
    [nodes]
  );
  const width = useMemo(
    () =>
      Math.max(0, ...nodes.map(({ label }) => label.length)) * CHARACTER_WIDTH
      + OPTION_PADDING,
    [nodes]
  );

  return (
    <AutoComplete
      className={style.search}
      data-testid="node-select"
      aria-label="Search node"
      value={text}
      onChange={(value) => setText(value ?? "")}
      onSelect={(id: string, { node }) => {
        setText(node.label);
        onSelect(id);
      }}
      options={options}
      showSearch={{
        filterOption: (input, option) =>
          [option?.value, option?.label].some((value) =>
            value?.toLowerCase().includes(input.toLowerCase())
          ),
      }}
      optionRender={({ data: { node } }) => (
        <div
          className={style.option}
          data-testid="node-option"
          title={node.label}
        >
          <NodeIcon type={node.node_type} size={20} />
          <span>{node.label}</span>
        </div>
      )}
      defaultActiveFirstOption
      listHeight={480}
      classNames={{ popup: { root: style.popup } }}
      styles={{
        popup: {
          root: { "--content-width": `${width}px` } as CSSProperties,
        },
      }}
    >
      <Input
        placeholder="Search apps, topics and connectors"
        prefix={<SearchOutlined />}
        allowClear
      />
    </AutoComplete>
  );
};

export default Search;
