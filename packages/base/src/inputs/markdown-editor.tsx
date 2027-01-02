import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { Markdown } from "../content/markdown.js";
import { Button } from "../controls/button.js";
import { TextareaInput } from "./textarea-input.js";
import type { TextareaInputProps } from "./textarea-input.js";
import { ToggleInput } from "./toggle-input.js";

import styles from "../controls/action-group.module.scss";

const labels = {
  bold: "Bold",
  code: "Code",
  italic: "Italic",
  preview: "Preview",
};
const formatting = [
  ["bold", "**"],
  ["italic", "_"],
  ["code", "`"],
] as const;
export type MarkdownEditorProps = Omit<
  TextareaInputProps,
  "value" | "defaultValue" | "onChange" | "children"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  labels?: Partial<typeof labels>;
};

export const MarkdownEditor = ({
  value,
  defaultValue = "",
  labels: translations,
  onValueChange,
  ref,
  disabled,
  readOnly,
  maxLength,
  ...props
}: MarkdownEditorProps) => {
  const [draft, setDraft] = useState(defaultValue);
  const source = value ?? draft;
  const [preview, setPreview] = useState(false);
  const text = { ...labels, ...translations };
  const input = useRef<HTMLTextAreaElement>(null);
  const switchId = useId();
  useImperativeHandle(ref, () => input.current as HTMLTextAreaElement, []);
  const selection = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    if (selection.current) {
      input.current?.setSelectionRange(...selection.current);
      selection.current = null;
    }
  });
  const change = (next: string) => {
    if (value === undefined) {
      setDraft(next);
    }
    onValueChange?.(next);
  };
  const format = (marker: string) => {
    const area = input.current;
    if (!area) {
      return;
    }
    const { selectionStart: start, selectionEnd: end } = area;
    const selected = source.slice(start, end);
    const wrapped =
      start >= marker.length &&
      source.slice(start - marker.length, start) === marker &&
      source.startsWith(marker, end);
    const offset = wrapped ? -marker.length : marker.length;
    const next = wrapped
      ? source.slice(0, start + offset) + selected + source.slice(end - offset)
      : source.slice(0, start) + marker + selected + marker + source.slice(end);
    area.focus();
    if (maxLength !== undefined && next.length > maxLength) {
      return;
    }
    selection.current = [start + offset, end + offset];
    change(next);
  };
  return (
    <div className={styles.stack}>
      <div className={styles.actions}>
        {formatting.map(([name, marker]) => (
          <Button
            key={name}
            variant="secondary"
            disabled={Boolean(disabled || readOnly)}
            onClick={() => format(marker)}
          >
            {text[name]}
          </Button>
        ))}
        <label className={styles.visibility} htmlFor={switchId}>
          <ToggleInput
            id={switchId}
            checked={preview}
            disabled={disabled}
            onCheckedChange={setPreview}
          />
          {text.preview}
        </label>
      </div>
      <TextareaInput
        {...props}
        maxLength={maxLength}
        ref={input}
        value={source}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(event) => change(event.currentTarget.value)}
      />
      {preview && <Markdown content={source} />}
    </div>
  );
};
