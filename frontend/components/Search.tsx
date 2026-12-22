import { AutoComplete, Space } from "antd";
import React, { useEffect, useRef, useState } from "react";
import { Node as GraphNode } from "../lib/api/model";
import { useRouter } from "../lib/router";
import Node from "./graph/Node";

const ICON_SIZE = 18;

const NodeIcon = ({ nodeType }: { nodeType: string }) => (
  <img
    src={nodeType + ".svg"}
    alt={nodeType + "-icon"}
    height={ICON_SIZE}
    data-testid="node-icon"
  />
);

interface SearchProps {
  nodes: GraphNode[] | undefined;
  focusedNode: Node | undefined;
  setFocusedNode: Function;
  setDetailNode: Function;
}

const Search = (props: SearchProps) => {
  const router = useRouter();
  const width = props.nodes?.length
    ? Math.max(...props.nodes.map((node) => node.label.length)) * 8
    : 300;
  const [inputValue, setInputValue] = useState<string | undefined>(
    props.focusedNode?.label
  );
  // When the user picks from the dropdown, onSelect sets this ref so the
  // focusedNode effect doesn't immediately overwrite the displayed value.
  const selectedFromDropdown = useRef(false);

  // keep the input in sync when focusedNode is set externally (e.g. via URL param)
  useEffect(() => {
    if (selectedFromDropdown.current) {
      selectedFromDropdown.current = false;
      return;
    }
    setInputValue(props.focusedNode?.label);
  }, [props.focusedNode]);

  const pushRouteFocusNode = (nodeId: string) => {
    const pipeline = router.query.pipeline;
    router.push(
      `/?${pipeline ? `pipeline=${pipeline}&` : ""}focus-node=${nodeId}`
    );
  };

  return (
    <AutoComplete
      data-testid="node-select"
      style={{
        width: width,
        maxWidth: 480,
      }}
      placeholder="Search Node"
      allowClear={true}
      defaultActiveFirstOption={true}
      listHeight={512}
      styles={{ popup: { root: { minWidth: ICON_SIZE + width + 40 } } }}
      showSearch={{
        filterOption: (inputValue, option) =>
          [option?.value, option?.label].some((text) =>
            text?.toUpperCase().includes(inputValue.toUpperCase())
          ),
      }}
      options={props.nodes?.map((node) => ({
        value: node.id,
        label: node.label,
        node,
      }))}
      optionRender={({ data: { node } }) => (
        <Space data-testid="node-option">
          <NodeIcon nodeType={node.node_type} />
          {node.label}
        </Space>
      )}
      value={inputValue}
      onChange={(val) => setInputValue(val)}
      onSelect={(nodeId: string, { node }) => {
        selectedFromDropdown.current = true;
        props.setFocusedNode(node);
        props.setDetailNode(node);
        setInputValue(nodeId);
        pushRouteFocusNode(nodeId);
      }}
    />
  );
};

export default Search;
