import { useId, useState } from "react";
import type { ComponentPropsWithRef, Ref } from "react";

import { NumberInput } from "./native-value-inputs.js";

import styles from "./input.module.scss";

const units = [
  "years",
  "months",
  "weeks",
  "days",
  "hours",
  "minutes",
  "seconds",
] as const;
type Unit = (typeof units)[number];
const labels = {
  days: "Days",
  hours: "Hours",
  minutes: "Minutes",
  months: "Months",
  seconds: "Seconds",
  weeks: "Weeks",
  years: "Years",
};
const format =
  /^P(?:(?<years>\d+)Y)?(?:(?<months>\d+)M)?(?:(?<weeks>\d+)W)?(?:(?<days>\d+)D)?(?:T(?:(?<hours>\d+)H)?(?:(?<minutes>\d+)M)?(?:(?<seconds>\d+(?:[.,]\d+)?)S)?)?$/u;
const decode = (value: string) => {
  const parts = format.exec(value);
  return units.map((unit) => parts?.groups?.[unit]?.replace(",", ".") ?? "");
};
const part = (amount: string | undefined, unit: string) =>
  amount ? `${amount}${unit}` : "";
const encode = (parts: string[]) => {
  if (!parts.some(Boolean)) {
    return "";
  }
  const [years, months, weeks, days, hours, minutes, seconds] = parts;
  if (weeks && parts.filter(Boolean).length === 1) {
    return `P${weeks}W`;
  }
  const totalDays = weeks
    ? String(Number(weeks) * 7 + Number(days || 0))
    : days;
  const date = part(years, "Y") + part(months, "M") + part(totalDays, "D");
  const time = part(hours, "H") + part(minutes, "M") + part(seconds, "S");
  return `P${date}${time ? `T${time}` : ""}`;
};
export type DurationInputProps = Pick<
  ComponentPropsWithRef<"fieldset">,
  | "className"
  | "aria-label"
  | "aria-labelledby"
  | "aria-describedby"
  | "aria-invalid"
  | "disabled"
  | "form"
  | "onBlur"
  | "id"
  | "name"
> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
  labels?: Partial<Record<Unit | "calendar", string>>;
  required?: boolean;
};
export const DurationInput = ({
  value,
  defaultValue = "",
  onValueChange,
  ref,
  labels: custom,
  required,
  name,
  id,
  form,
  className,
  onBlur,
  ...group
}: DurationInputProps) => {
  const prefix = useId();
  const [draft, setDraft] = useState(() => decode(defaultValue));
  const iso = value ?? encode(draft);
  const parts = value === undefined ? draft : decode(value);
  const segment = (unit: Unit) => {
    const index = units.indexOf(unit);
    const inputId = unit === "hours" ? (id ?? prefix) : `${prefix}-${unit}`;
    return (
      <label key={unit} htmlFor={inputId}>
        {custom?.[unit] ?? labels[unit]}
        <NumberInput
          id={inputId}
          ref={unit === "hours" ? ref : undefined}
          min={0}
          step={unit === "seconds" ? "any" : 1}
          inputMode={unit === "seconds" ? "decimal" : "numeric"}
          placeholder="0"
          value={parts[index] ?? ""}
          form={form}
          required={required && !iso && unit === "hours"}
          aria-invalid={group["aria-invalid"]}
          onChange={(event) => {
            const raw = event.currentTarget.value;
            if (raw && !/^\d+(?:\.\d+)?$/u.test(raw)) {
              return;
            }
            if (unit !== "seconds" && raw.includes(".")) {
              return;
            }
            const next = parts.with(index, raw);
            if (value === undefined) {
              setDraft(next);
            }
            onValueChange?.(encode(next));
          }}
        />
      </label>
    );
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Observe bubbling blur only when focus leaves the entire group.
    <fieldset
      {...group}
      form={form}
      className={[styles.duration, className].filter(Boolean).join(" ")}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          onBlur?.(event);
        }
      }}
    >
      <div className={styles.segments}>
        {segment("days")}
        {segment("hours")}
        {segment("minutes")}
        {segment("seconds")}
      </div>
      <details open={parts.slice(0, 3).some(Boolean) || undefined}>
        <summary>{custom?.calendar ?? "Years, months and weeks"}</summary>
        <div className={styles.segments}>
          {segment("years")}
          {segment("months")}
          {segment("weeks")}
        </div>
      </details>
      <input type="hidden" name={name} form={form} value={iso} />
    </fieldset>
  );
};
