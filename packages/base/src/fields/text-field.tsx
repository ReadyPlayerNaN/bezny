import type { FieldValues } from "react-hook-form";

import { TextInput } from "../inputs/text-input.js";
import type { TextInputProps } from "../inputs/text-input.js";
import { bindTextField } from "./bound-text-field.js";
import type { TextControlProps } from "./bound-text-field.js";
import type { FieldBindingProps } from "./use-field-binding.js";

export type TextFieldControlProps = TextControlProps<TextInputProps>;
export type TextFieldProps<T extends FieldValues = FieldValues> =
  FieldBindingProps<T> & TextFieldControlProps;
export const TextField = bindTextField<TextFieldControlProps>(TextInput);

export type EmailFieldProps<T extends FieldValues = FieldValues> = Omit<
  TextFieldProps<T>,
  "type"
>;
export const EmailField = <T extends FieldValues = FieldValues>(
  props: EmailFieldProps<T>
) => <TextField<T> {...props} type="email" />;
