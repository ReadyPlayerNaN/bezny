import type { AriaAttributes, ComponentType } from "react";
import type {
  ControllerRenderProps,
  FieldValues,
  UseControllerProps,
} from "react-hook-form";

import { FieldFeedback } from "./field-feedback.js";
import { FieldLabel } from "./field-label.js";
import { useFieldBinding } from "./use-field-binding.js";
import type { FieldBindingProps } from "./use-field-binding.js";

import styles from "./field.module.scss";

export type TextControlProps<Input> = Omit<
  Input,
  | keyof UseControllerProps<FieldValues>
  | "value"
  | "onChange"
  | "onBlur"
  | "ref"
  | "id"
>;

type TextBinding = Omit<ControllerRenderProps, "value"> &
  AriaAttributes & { value: string; id: string; required: boolean };

export const bindTextField = <
  Input extends AriaAttributes & { required?: boolean | undefined },
>(
  Control: ComponentType<
    Omit<Input, keyof FieldBindingProps<FieldValues>> & TextBinding
  >
) =>
  function BoundTextField<T extends FieldValues>(
    props: FieldBindingProps<T> & Input
  ) {
    const {
      field,
      fieldState,
      fieldId,
      inputProps,
      label,
      help,
      error,
      helpId,
      errorId,
      describedBy,
      requiredByRules,
    } = useFieldBinding<T, Input>(props);
    const required = inputProps.required ?? requiredByRules;
    return (
      <div className={styles.field}>
        <FieldLabel htmlFor={fieldId} required={required}>
          {label}
        </FieldLabel>
        <Control
          {...inputProps}
          {...field}
          value={String(field.value ?? "")}
          id={fieldId}
          required={required}
          aria-invalid={fieldState.invalid || inputProps["aria-invalid"]}
          aria-describedby={describedBy}
        />
        <FieldFeedback
          error={error}
          help={help}
          errorId={errorId}
          helpId={helpId}
        />
      </div>
    );
  };
