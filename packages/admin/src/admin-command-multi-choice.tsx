import { CheckboxInput, FieldFeedback, FieldLabel } from "@bezny/base";
import { useId } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";

import type { AdminCommand } from "./admin-entity-model.js";
import {
  adminFilterSelectionLimit,
  decodeAdminFilterSelection,
  encodeAdminFilterSelection,
} from "./admin-filter-values.js";

import styles from "./admin-collection.module.scss";

const decodeCommandChoices = (value: string) => {
  try {
    return decodeAdminFilterSelection(value);
  } catch {
    return null;
  }
};

export const AdminCommandMultiChoice = ({
  input,
}: {
  input: NonNullable<AdminCommand["input"]>;
}) => {
  const id = useId();
  const errorId = `${id}-error`;
  const { t } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const { field, fieldState } = useController<{ value: string }>({
    name: "value",
    rules: {
      validate: (value) => {
        const values = decodeCommandChoices(value);
        return (
          (values !== null &&
            values.every((item) =>
              input.options?.some((option) => option.value === item)
            ) &&
            (input.validate?.(value) ?? true)) ||
          t("valueInvalid")
        );
      },
    },
  });
  const selected = (decodeCommandChoices(field.value) ?? []).filter((item) =>
    input.options?.some((option) => option.value === item)
  );
  const selectedSet = new Set(selected);
  return (
    <fieldset
      className={styles.choiceEditor}
      aria-describedby={fieldState.error ? errorId : undefined}
    >
      <legend>{input.label}</legend>
      {input.options?.map((option, index) => {
        const checked = selectedSet.has(option.value);
        return (
          <div key={option.value}>
            <CheckboxInput
              id={`${id}-${index}`}
              ref={index === 0 ? field.ref : undefined}
              autoFocus={index === 0}
              aria-invalid={fieldState.invalid || undefined}
              aria-describedby={fieldState.error ? errorId : undefined}
              checked={checked}
              disabled={
                !checked && selected.length >= adminFilterSelectionLimit
              }
              onBlur={() => field.onBlur()}
              onCheckedChange={(next) =>
                field.onChange(
                  encodeAdminFilterSelection(
                    next
                      ? [...selected, option.value]
                      : selected.filter((value) => value !== option.value)
                  )
                )
              }
            />
            <FieldLabel htmlFor={`${id}-${index}`}>{option.label}</FieldLabel>
          </div>
        );
      })}
      <FieldFeedback error={fieldState.error?.message} errorId={errorId} />
    </fieldset>
  );
};
