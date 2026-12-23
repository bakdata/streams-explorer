import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Search } from "lucide-react";
import { useMemo } from "react";
import style from "./Header.module.css";
import field from "./ui/Field.module.css";
import popup from "./ui/Popup.module.css";

const ALL = "All pipelines";

interface PipelineSelectProps {
  pipelines: string[];
  value: string | undefined;
  onChange: (pipeline: string | undefined) => void;
}

const PipelineSelect = (
  { pipelines, value, onChange }: PipelineSelectProps
) => {
  const items = useMemo(() => [ALL, ...pipelines], [pipelines]);
  return (
    <Combobox.Root
      items={items}
      value={value ?? ALL}
      onValueChange={(name) =>
        name && onChange(name === ALL ? undefined : name)}
      autoHighlight
    >
      <Combobox.Trigger
        className={`${field.field} ${style.pipeline}`}
        data-testid="pipeline-select"
        aria-label="Pipeline"
      >
        <span>{value ?? ALL}</span>
        <ChevronDown size={16} />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner
          className={popup.positioner}
          align="start"
          sideOffset={6}
          collisionPadding={12}
        >
          <Combobox.Popup className={popup.popup} aria-label="Pipelines">
            <div className={popup.filter}>
              <Search size={16} />
              <Combobox.Input placeholder="Filter pipelines" />
            </div>
            <Combobox.List className={popup.list}>
              {(name: string) => (
                <Combobox.Item key={name} value={name} className={popup.item}>
                  <span>{name}</span>
                  <Combobox.ItemIndicator className={popup.check}>
                    <Check size={16} />
                  </Combobox.ItemIndicator>
                </Combobox.Item>
              )}
            </Combobox.List>
            <Combobox.Empty className={popup.note}>
              No pipeline found
            </Combobox.Empty>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
};

export default PipelineSelect;
