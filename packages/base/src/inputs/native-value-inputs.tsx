import { Root, Track, Range, Thumb } from "@radix-ui/react-slider";
import type { ComponentPropsWithRef } from "react";

import { TextInput } from "./text-input.js";
import type { TextInputProps } from "./text-input.js";

import styles from "./input.module.scss";

export type WeekInputProps = Omit<TextInputProps, "type">;
export const WeekInput = (props: WeekInputProps) => (
  <TextInput {...props} type="week" />
);

export type NumberInputProps = Omit<TextInputProps, "type">;
export const NumberInput = (props: NumberInputProps) => (
  <TextInput {...props} type="number" />
);

export type RangeInputProps = Pick<
  ComponentPropsWithRef<typeof Root>,
  "min" | "max" | "step" | "dir" | "disabled" | "name" | "form"
> &
  Pick<
    ComponentPropsWithRef<typeof Thumb>,
    | "ref"
    | "id"
    | "className"
    | "aria-label"
    | "aria-labelledby"
    | "aria-describedby"
    | "aria-invalid"
    | "aria-valuetext"
    | "onFocus"
    | "onBlur"
  > & {
    value?: number;
    defaultValue?: number;
    onValueChange?: (value: number) => void;
    onValueCommit?: (value: number) => void;
  };
export const RangeInput = ({
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  dir,
  disabled,
  name,
  form,
  onValueChange,
  onValueCommit,
  className,
  ...thumb
}: RangeInputProps) => (
  <Root
    className={[styles.slider, className].filter(Boolean).join(" ")}
    min={min}
    max={max}
    step={step}
    dir={dir}
    disabled={disabled}
    name={name}
    form={form}
    value={value === undefined ? undefined : [value]}
    defaultValue={[
      defaultValue ??
        Math.min(max, min + Math.round((max - min) / (2 * step)) * step),
    ]}
    onValueChange={([next]) => {
      if (next !== undefined) {
        onValueChange?.(next);
      }
    }}
    onValueCommit={([next]) => {
      if (next !== undefined) {
        onValueCommit?.(next);
      }
    }}
  >
    <Track className={styles.track}>
      <Range className={styles.fill} />
    </Track>
    <Thumb {...thumb} className={styles.thumb} />
  </Root>
);

export type ColorInputProps = Omit<TextInputProps, "type">;
export const ColorInput = (props: ColorInputProps) => (
  <TextInput {...props} type="color" />
);
