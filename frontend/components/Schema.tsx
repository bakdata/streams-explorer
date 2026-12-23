import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import {
  useGetNodeSchemaApiNodeNodeIdSchemaVersionGet,
  useGetNodeSchemaVersionsApiNodeNodeIdSchemaGet,
} from "../lib/api/fetchers";
import style from "./Details.module.css";
import Json from "./Json";
import field from "./ui/Field.module.css";
import Notice from "./ui/Notice";
import popup from "./ui/Popup.module.css";

interface VersionSelectProps {
  versions: number[];
  value: number;
  onChange: (version: number) => void;
}

const VersionSelect = ({ versions, value, onChange }: VersionSelectProps) => (
  <Select.Root
    value={value}
    onValueChange={(version) => version !== null && onChange(version)}
    modal={false}
  >
    <Select.Trigger
      className={`${field.field} ${field.small}`}
      data-testid="schema-version"
      aria-label="Schema version"
    >
      v{value}
      <ChevronDown size={12} />
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner
        className={popup.positioner}
        alignItemWithTrigger={false}
        align="end"
        sideOffset={6}
      >
        <Select.Popup className={popup.popup}>
          <Select.List className={popup.list}>
            {versions.toReversed().map((version) => (
              <Select.Item
                key={version}
                value={version}
                className={popup.item}
              >
                <Select.ItemText>v{version}</Select.ItemText>
                <Select.ItemIndicator className={popup.check}>
                  <Check size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.List>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
);

const Schema = ({ nodeId, title }: { nodeId: string; title: string }) => {
  const [selected, setSelected] = useState<number>();
  const { data: versions = [], isLoading: isLoadingVersions } =
    useGetNodeSchemaVersionsApiNodeNodeIdSchemaGet(nodeId);
  const version = selected ?? versions.at(-1);
  const { data: schema, isLoading: isLoadingSchema } =
    useGetNodeSchemaApiNodeNodeIdSchemaVersionGet(nodeId, version!, {
      query: { enabled: version !== undefined },
    });
  const isLoading = isLoadingVersions || isLoadingSchema;

  return (
    <>
      <dt>
        {title}
        {version !== undefined && versions.length > 1 && (
          <VersionSelect
            versions={versions}
            value={version}
            onChange={setSelected}
          />
        )}
      </dt>
      <dd>
        {isLoading && <div className={`${style.bone} ${style.boneBlock}`} />}
        {!isLoading && version === undefined && (
          <Notice type="info" data-testid="no-schema-versions">
            No schema available
          </Notice>
        )}
        {!isLoading && version !== undefined && !schema && (
          <Notice type="error" data-testid="no-schema">
            Error loading schema
          </Notice>
        )}
        {schema && (
          <div className={style.content} data-testid="schema">
            <Json value={schema} />
          </div>
        )}
      </dd>
    </>
  );
};

export default Schema;
