import { TextInput } from "./text-input.js";
import type { TextInputProps } from "./text-input.js";

export type WeekInputProps = Omit<TextInputProps, "type">;
export const WeekInput = (props: WeekInputProps) => (
  <TextInput {...props} type="week" />
);

export type NumberInputProps = Omit<TextInputProps, "type">;
export const NumberInput = (props: NumberInputProps) => (
  <TextInput {...props} type="number" />
);

export type RangeInputProps = Omit<TextInputProps, "type">;
export const RangeInput = (props: RangeInputProps) => (
  <TextInput {...props} type="range" />
);

export type ColorInputProps = Omit<TextInputProps, "type">;
export const ColorInput = (props: ColorInputProps) => (
  <TextInput {...props} type="color" />
);
