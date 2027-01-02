import type { FieldValues } from "react-hook-form";

import { MarkdownEditor } from "../inputs/markdown-editor.js";
import type { MarkdownEditorProps } from "../inputs/markdown-editor.js";
import { bindTextField } from "./bound-text-field.js";
import type { TextControlProps } from "./bound-text-field.js";
import type { FieldBindingProps } from "./use-field-binding.js";

type MarkdownControlProps = Omit<
  TextControlProps<MarkdownEditorProps>,
  "onValueChange"
>;
export type MarkdownFieldProps<T extends FieldValues = FieldValues> =
  FieldBindingProps<T> & MarkdownControlProps;

export const MarkdownField = bindTextField<MarkdownControlProps>(
  ({ onChange: handleChange, ...control }) => (
    <MarkdownEditor {...control} onValueChange={handleChange} />
  )
);
