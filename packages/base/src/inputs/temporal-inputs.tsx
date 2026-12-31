import type { ComponentPropsWithRef } from "react";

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
export type TimezoneInputProps = Omit<
  ComponentPropsWithRef<"select">,
  "children" | "multiple"
> & { timezones?: readonly string[] };
export const TimezoneInput = ({
  timezones = defaultZones,
  className,
  ...props
}: TimezoneInputProps) => (
  <span
    className={[
      styles.control,
      (props["aria-invalid"] === true || props["aria-invalid"] === "true") &&
        styles.invalid,
    ]
      .filter(Boolean)
      .join(" ")}
    dir={props.dir}
    data-disabled={props.disabled ? "" : undefined}
  >
    <select
      {...props}
      translate="no"
      className={[styles.input, className].filter(Boolean).join(" ")}
    >
      <option value="">—</option>
      {timezones.map((zone) => (
        <option key={zone} value={zone}>
          {zone}
        </option>
      ))}
    </select>
  </span>
);
