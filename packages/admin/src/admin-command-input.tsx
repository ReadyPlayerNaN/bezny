import {
  Button,
  DateField,
  FieldFeedback,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  TextField,
  TextareaField,
  Submit,
} from "@bezny/base";
import { useId, useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { AdminCommandMultiChoice } from "./admin-command-multi-choice.js";
import { AdminCommandSorting } from "./admin-command-sorting.js";
import type { AdminCommand } from "./admin-entity-model.js";
import { decodeAdminFilterSelection } from "./admin-filter-values.js";
import { isAdminNumberValue } from "./admin-number-value.js";
import { AdminReferenceFilterInput } from "./admin-reference-filter-input.js";

const CommandTextField = ({
  input,
  formElement,
}: {
  input: NonNullable<AdminCommand["input"]>;
  formElement: HTMLFormElement | null;
}) => {
  const { t, i18n } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const validate = (value: string) =>
    !input.validate || input.validate(value) || t("valueInvalid");
  if (input.type === "date") {
    return (
      <DateField
        name="value"
        label={input.label}
        autoFocus
        dir={i18n.dir()}
        locale={i18n.resolvedLanguage ?? i18n.language}
        portalContainer={formElement}
        focusCalendarOnOpen
        labels={{
          chooseYear: t("calendarChooseYear"),
          clear: t("calendarClear"),
          invalid: t("calendarInvalid"),
          next: t("calendarNext"),
          nextYears: t("calendarNextYears"),
          open: t("calendarOpen"),
          outOfRange: t("valueInvalid"),
          previous: t("calendarPrevious"),
          previousYears: t("calendarPreviousYears"),
          today: t("calendarToday"),
        }}
        rules={{ validate }}
        {...(input.minDate ? { min: input.minDate } : {})}
        {...(input.maxDate ? { max: input.maxDate } : {})}
      />
    );
  }
  if (input.type === "textarea") {
    return (
      <TextareaField<{ value: string }>
        name="value"
        label={input.label}
        autoFocus
        maxLength={input.maxLength}
        rules={{ validate }}
      />
    );
  }
  const validateNumber = (value: string) => {
    // Browsers expose an unfinished number (for example `e`) as an empty value.
    // The form opts out of native validation, so reject badInput through RHF.
    const control = formElement?.elements.namedItem("value");
    if (control instanceof HTMLInputElement && control.validity.badInput) {
      return t("numberInvalid");
    }
    return (
      (((input.allowEmpty && value === "") ||
        isAdminNumberValue(value, {
          max: input.max ?? Number.MAX_SAFE_INTEGER,
          min: input.min ?? 1,
          step: input.step ?? 1,
        })) &&
        validate(value)) ||
      t(input.step === undefined ? "numberInvalid" : "valueInvalid")
    );
  };
  return (
    <TextField<{ value: string }>
      name="value"
      label={input.label}
      autoFocus
      type={input.type ?? "text"}
      min={input.min}
      max={input.max}
      step={input.step}
      maxLength={input.maxLength}
      rules={
        input.type === "number"
          ? {
              required: input.allowEmpty ? false : t("numberRequired"),
              validate: validateNumber,
            }
          : { validate }
      }
    />
  );
};
const CommandSelectField = ({
  input,
  container,
}: {
  input: NonNullable<AdminCommand["input"]>;
  container: HTMLFormElement | null;
}) => {
  const { t, i18n } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const errorId = useId();
  const emptyValue = input.allowEmpty ? "empty" : "";
  const validate = (value: string) => {
    const offered =
      value === ""
        ? input.allowEmpty
        : input.options?.some((option) => option.value === value);
    return (offered && (input.validate?.(value) ?? true)) || t("valueInvalid");
  };
  return (
    <Controller<{ value: string }>
      name="value"
      rules={{ validate }}
      render={({ field, fieldState }) => (
        <>
          <Select
            dir={i18n.dir()}
            name={field.name}
            required={!input.allowEmpty}
            value={field.value ? `value:${field.value}` : emptyValue}
            onValueChange={(value) =>
              field.onChange(
                value === "empty" ? "" : value.slice("value:".length)
              )
            }
          >
            <SelectTrigger
              ref={field.ref}
              autoFocus
              onBlur={() => field.onBlur()}
              aria-label={input.label}
              aria-invalid={fieldState.invalid || undefined}
              aria-describedby={fieldState.error ? errorId : undefined}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              container={container}
              lang={i18n.resolvedLanguage ?? i18n.language}
            >
              {input.allowEmpty && (
                <SelectItem value="empty">{t("all")}</SelectItem>
              )}
              {input.options?.map((option) => (
                <SelectItem key={option.value} value={`value:${option.value}`}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldFeedback error={fieldState.error?.message} errorId={errorId} />
        </>
      )}
    />
  );
};
const validReferenceValue = (value: string, multiple: boolean) => {
  if (!multiple) {
    return value.length <= 200;
  }
  try {
    decodeAdminFilterSelection(value);
    return true;
  } catch {
    return false;
  }
};

const CommandReferenceField = ({
  input,
  container,
}: {
  input: NonNullable<AdminCommand["input"]>;
  container: HTMLFormElement | null;
}) => {
  const errorId = useId();
  const { t } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const { reference, multiple = false } = input;
  if (!reference) {
    return null;
  }
  return (
    <Controller<{ value: string }>
      name="value"
      rules={{
        validate: (value) =>
          (validReferenceValue(value, multiple) &&
            (input.validate?.(value) ?? true)) ||
          t("valueInvalid"),
      }}
      render={({ field, fieldState }) => (
        <>
          <AdminReferenceFilterInput
            reference={reference}
            label={input.label}
            multiple={multiple}
            value={
              validReferenceValue(field.value, multiple) ? field.value : ""
            }
            onChange={(value) => field.onChange(value)}
            onBlur={() => field.onBlur()}
            name={field.name}
            inputRef={field.ref}
            autoFocus
            portalContainer={container}
            invalid={fieldState.invalid}
            describedBy={fieldState.error ? errorId : undefined}
          />
          <FieldFeedback error={fieldState.error?.message} errorId={errorId} />
        </>
      )}
    />
  );
};

export const AdminCommandInput = ({
  command,
  apply,
  cancel,
  cancelLabel,
}: {
  command: AdminCommand;
  apply: (value: string) => void | Promise<void>;
  cancel: () => void;
  cancelLabel?: string;
}) => {
  const { input } = command;
  const [formElement, setFormElement] = useState<HTMLFormElement | null>(null);
  const { t } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const form = useForm<{ value: string }>({
    defaultValues: { value: input?.value ?? "" },
  });
  if (!input) {
    return null;
  }
  let editor = <CommandTextField input={input} formElement={formElement} />;
  if (input.options) {
    editor = <CommandSelectField input={input} container={formElement} />;
  }
  if (input.multiple) {
    editor = <AdminCommandMultiChoice input={input} />;
  }
  if (input.reference) {
    editor = <CommandReferenceField input={input} container={formElement} />;
  }
  if (input.sorting) {
    editor = <AdminCommandSorting input={input} container={formElement} />;
  }
  return (
    <FormProvider {...form}>
      <form
        ref={setFormElement}
        noValidate
        onSubmit={form.handleSubmit(({ value }) => apply(value))}
      >
        {editor}
        <Submit>{t("applyCommand")}</Submit>
        <Button variant="secondary" onClick={cancel}>
          {cancelLabel ?? t("backCommands")}
        </Button>
      </form>
    </FormProvider>
  );
};
