import type { ComponentPropsWithRef, Ref } from "react";

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "./select.js";
import type { SelectProps } from "./select.js";
import { TextInput } from "./text-input.js";
import type { TextInputProps } from "./text-input.js";

import styles from "./input.module.scss";

export type TimeInputProps = Omit<TextInputProps, "type">;
export const TimeInput = (props: TimeInputProps) => (
  <TextInput {...props} type="time" />
);

export type DateTimeInputProps = Omit<TextInputProps, "type">;
export const DateTimeInput = (props: DateTimeInputProps) => (
  <TextInput {...props} type="datetime-local" />
);

// A fraction is permitted only on the smallest specified unit. Weeks stand alone.
const amount = String.raw`\d+(?:[.,]\d+)?`;
const durationPattern = `P(?=\\d|T\\d)(?!.*[.,]\\d+[YMDHMS].)(?:${amount}W|(?:${amount}Y)?(?:${amount}M)?(?:${amount}D)?(?:T(?=\\d)(?:${amount}H)?(?:${amount}M)?(?:${amount}S)?)?)`;
export type DurationInputProps = Omit<TextInputProps, "type" | "pattern">;
export const DurationInput = (props: DurationInputProps) => (
  <TextInput
    data-duration=""
    dir="ltr"
    spellCheck={false}
    placeholder="PT1H30M…"
    {...props}
    type="text"
    pattern={durationPattern}
  />
);

const defaultZones = ["UTC", ...(Intl.supportedValuesOf?.("timeZone") ?? [])];
export type TimezoneInputProps = Pick<
  SelectProps,
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "filterLabel"
  | "emptyLabel"
  | "dir"
  | "name"
  | "form"
  | "required"
  | "disabled"
  | "autoComplete"
> &
  Pick<
    ComponentPropsWithRef<typeof SelectTrigger>,
    | "aria-label"
    | "aria-labelledby"
    | "aria-invalid"
    | "aria-describedby"
    | "id"
    | "className"
    | "onBlur"
  > & {
    timezones?: readonly string[];
    placeholder?: string;
    ref?: Ref<HTMLButtonElement | HTMLSelectElement>;
  };
export const TimezoneInput = ({
  timezones = defaultZones,
  className,
  ref,
  placeholder = "—",
  id,
  onBlur,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...select
}: TimezoneInputProps) => (
  <Select {...select}>
    <SelectTrigger
      id={id}
      onBlur={onBlur}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid}
      ref={ref as ComponentPropsWithRef<typeof SelectTrigger>["ref"]}
      translate="no"
      className={[styles.timezone, className].filter(Boolean).join(" ")}
    >
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {timezones.map((zone) => (
        <SelectItem key={zone} value={zone}>
          {zone}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);
