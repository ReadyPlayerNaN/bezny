import type { FieldValues } from "react-hook-form";

import { calendarInputLabels } from "../inputs/calendar-input-props.js";
import type { DateRange } from "../inputs/calendar-period.js";
import { DateRangeInput } from "../inputs/date-range-input.js";
import type { DateRangeInputProps } from "../inputs/date-range-input.js";
import {
  calendarValidator,
  withCalendarValidation,
} from "./calendar-field-validation.js";
import { FieldFeedback } from "./field-feedback.js";
import { FieldLabel } from "./field-label.js";
import { useFieldBinding } from "./use-field-binding.js";
import type { FieldBindingProps } from "./use-field-binding.js";

import styles from "./field.module.scss";

type RangeControlProps = Omit<
  DateRangeInputProps,
  | "value"
  | "onValueChange"
  | "onDraftChange"
  | "ref"
  | "throughRef"
  | "suppressDraftFeedback"
  | "name"
  | "id"
  | "disabled"
  | "onBlur"
>;
export type DateRangeFieldProps<T extends FieldValues = FieldValues> =
  FieldBindingProps<T> & RangeControlProps;

const emptyRange = { from: "", through: "" };
const isRange = (value: unknown): value is DateRange =>
  typeof value === "object" &&
  value !== null &&
  "from" in value &&
  typeof value.from === "string" &&
  "through" in value &&
  typeof value.through === "string";

export const DateRangeField = <T extends FieldValues = FieldValues>(
  props: DateRangeFieldProps<T>
) => {
  const validateDate = calendarValidator("date", props);
  const labels = calendarInputLabels("date", props.labels);
  const rule = props.rules?.required;
  const required =
    props.required ?? Boolean(typeof rule === "object" ? rule.value : rule);
  const message = typeof rule === "object" ? rule.message : rule;
  const missing = typeof message === "string" ? message : labels.invalid;
  const check = (date: string) =>
    required && !date ? missing : validateDate(date);
  const validate = (value: unknown = emptyRange) => {
    if (!isRange(value)) {
      return labels.invalid;
    }
    const from = check(value.from);
    if (from !== true) {
      return from;
    }
    const through = check(value.through);
    if (through !== true) {
      return through;
    }
    return value.through && value.from > value.through ? labels.invalid : true;
  };
  const {
    field,
    fieldId,
    label,
    help,
    error,
    errorId,
    helpId,
    describedBy,
    fieldState,
    inputProps,
  } = useFieldBinding<T, RangeControlProps>({
    ...props,
    rules: withCalendarValidation<T>(props.rules, validate),
  });
  const { onChange: handleChange, onBlur: handleBlur } = field;
  const value = isRange(field.value) ? field.value : emptyRange;
  const focusEnd =
    check(value.from) === true &&
    (check(value.through) !== true ||
      Boolean(value.through && value.from > value.through));
  return (
    <fieldset className={styles.field}>
      <legend>
        <FieldLabel asComponent="span" required={required}>
          {label}
        </FieldLabel>
      </legend>
      <DateRangeInput
        {...inputProps}
        id={fieldId}
        name={field.name}
        disabled={field.disabled}
        required={required}
        ref={focusEnd ? undefined : field.ref}
        throughRef={focusEnd ? field.ref : undefined}
        value={value}
        onValueChange={handleChange}
        onDraftChange={handleChange}
        onBlur={handleBlur}
        aria-invalid={fieldState.invalid || inputProps["aria-invalid"]}
        aria-describedby={describedBy}
        suppressDraftFeedback={Boolean(error)}
      />
      <FieldFeedback
        help={help}
        helpId={helpId}
        error={error}
        errorId={errorId}
      />
    </fieldset>
  );
};
