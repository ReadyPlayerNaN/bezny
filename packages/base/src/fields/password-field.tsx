import type { FieldValues } from "react-hook-form";

import { PasswordInput } from "../inputs/password-input.js";
import type { PasswordInputProps } from "../inputs/password-input.js";
import { bindTextField } from "./bound-text-field.js";
import type { TextControlProps } from "./bound-text-field.js";
import type { FieldBindingProps } from "./use-field-binding.js";

export type PasswordFieldProps<T extends FieldValues = FieldValues> =
  FieldBindingProps<T> & TextControlProps<PasswordInputProps>;
export const PasswordField =
  bindTextField<TextControlProps<PasswordInputProps>>(PasswordInput);
