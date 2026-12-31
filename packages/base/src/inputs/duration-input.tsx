import { useMemo, useState } from "react";

import { durationCodec } from "./duration-value.js";
import type { DurationOptions } from "./duration-value.js";
import { TextInput } from "./text-input.js";
import type { TextInputProps } from "./text-input.js";

export type DurationInputProps = DurationOptions &
  Omit<
    TextInputProps,
    "value" | "defaultValue" | "onChange" | "type" | "pattern"
  > & {
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
  };
export const DurationInput = ({
  value,
  defaultValue = "",
  onValueChange,
  locale,
  minUnit,
  maxUnit,
  clockFormat,
  name,
  onBlur,
  ...props
}: DurationInputProps) => {
  const codec = useMemo(
    () => durationCodec({ clockFormat, locale, maxUnit, minUnit }),
    [locale, minUnit, maxUnit, clockFormat]
  );
  const [local, setLocal] = useState(defaultValue);
  const [draft, setDraft] = useState<string | null>(null);
  const iso = value ?? local;
  const text = draft ?? codec.display(iso);
  const parsed = codec.parse(text);
  const invalid = parsed === null;
  return (
    <>
      <TextInput
        data-duration=""
        placeholder={`${codec.example}…`}
        spellCheck={false}
        {...props}
        type="text"
        value={text}
        pattern={invalid ? "(?!)" : undefined}
        aria-invalid={invalid || props["aria-invalid"]}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          const result = codec.parse(next);
          if (result !== null) {
            if (value === undefined) {
              setLocal(result);
            }
            onValueChange?.(result);
          }
        }}
        onBlur={(event) => {
          if (!invalid) {
            setDraft(null);
          }
          onBlur?.(event);
        }}
      />
      <input
        type="hidden"
        name={name}
        disabled={props.disabled}
        form={props.form}
        value={invalid ? "" : iso}
      />
    </>
  );
};
