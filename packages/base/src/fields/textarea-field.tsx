import type { FieldValues } from "react-hook-form";

import { TextareaInput } from "../inputs/textarea-input.js";
import type { TextareaInputProps } from "../inputs/textarea-input.js";
import { bindTextField } from "./bound-text-field.js";
import type { TextControlProps } from "./bound-text-field.js";
import type { FieldBindingProps } from "./use-field-binding.js";

export type TextareaFieldControlProps = TextControlProps<TextareaInputProps>;
export type TextareaFieldProps<T extends FieldValues = FieldValues> =
  FieldBindingProps<T> & TextareaFieldControlProps;
export const TextareaField =
  bindTextField<TextareaFieldControlProps>(TextareaInput);
