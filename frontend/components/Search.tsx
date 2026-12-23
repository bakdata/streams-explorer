import { Combobox } from "@base-ui/react/combobox";
import { Search as SearchIcon, X } from "lucide-react";
import type { Node } from "../lib/api/model";
import type { AppStatus } from "./graph/model";
import NodeIcon from "./NodeIcon";
import style from "./Search.module.css";
import field from "./ui/Field.module.css";
import popup from "./ui/Popup.module.css";

const LIMIT = 100;

const matches = ({ id, label }: Node, query: string) =>
  [id, label].some((text) => text.toLowerCase().includes(query.toLowerCase()));

interface SearchProps {
  nodes: Node[];
  statuses: ReadonlyMap<string, AppStatus>;
  focusedId: string | undefined;
  onChange: (id: string | undefined) => void;
}

const Hint = () => {
  const { length } = Combobox.useFilteredItems<Node>();
  return length < LIMIT
    ? null
    : `The first ${LIMIT} matches. Type more to narrow them down.`;
};

const Search = ({ nodes, statuses, focusedId, onChange }: SearchProps) => (
  <Combobox.Root
    items={nodes}
    value={nodes.find(({ id }) => id === focusedId) ?? null}
    onValueChange={(node) => onChange(node?.id)}
    itemToStringLabel={(node: Node) => node.label}
    isItemEqualToValue={(a: Node, b: Node) => a.id === b.id}
    filter={matches}
    limit={LIMIT}
    autoHighlight
  >
    <Combobox.InputGroup
      className={`${field.field} ${style.search}`}
      data-testid="node-select"
    >
      <SearchIcon size={16} />
      <Combobox.Input
        aria-label="Search node"
        placeholder="Search apps, topics and connectors"
      />
      <Combobox.Clear className={field.clear} aria-label="Clear search">
        <X size={14} />
      </Combobox.Clear>
    </Combobox.InputGroup>
    <Combobox.Portal>
      <Combobox.Positioner
        className={popup.positioner}
        align="start"
        sideOffset={6}
        collisionPadding={12}
      >
        <Combobox.Popup className={popup.popup} aria-label="Nodes">
          <Combobox.List className={popup.list}>
            {(node: Node) => (
              <Combobox.Item
                key={node.id}
                value={node}
                className={popup.item}
                data-testid="node-option"
                title={node.label}
              >
                <NodeIcon
                  type={node.node_type}
                  size={20}
                  status={statuses.get(node.id)}
                />
                <span>{node.label}</span>
              </Combobox.Item>
            )}
          </Combobox.List>
          <Combobox.Empty className={popup.note}>No node found</Combobox.Empty>
          <Combobox.Status className={popup.note}>
            <Hint />
          </Combobox.Status>
        </Combobox.Popup>
      </Combobox.Positioner>
    </Combobox.Portal>
  </Combobox.Root>
);

export default Search;
