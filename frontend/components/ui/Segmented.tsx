import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { CSSProperties } from "react";
import style from "./Segmented.module.css";

interface SegmentedProps<T extends string | number> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

const Segmented = <T extends string | number>(
  { label, options, value, onChange }: SegmentedProps<T>
) => (
  <RadioGroup
    aria-label={label}
    className={style.segmented}
    value={value}
    onValueChange={(value) => onChange(value)}
    style={{
      "--count": options.length,
      "--index": options.findIndex((option) => option.value === value),
    } as CSSProperties}
  >
    {options.map((option) => (
      <Radio.Root
        key={option.value}
        value={option.value}
        aria-label={option.label}
        className={style.segment}
      >
        {option.label}
      </Radio.Root>
    ))}
  </RadioGroup>
);

export default Segmented;
