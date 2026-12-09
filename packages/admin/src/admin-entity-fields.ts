import type { Atom } from "jotai";
import type { ComponentType, ReactNode } from "react";
import type { Resolver } from "react-hook-form";

/** Flat form values are parsed into domain mutation values by parseValues. */
export type AdminFormValues = Record<string, string | number | boolean>;

/**
 * Field evaluation scope. The record is the validated entity record when
 * one exists; it is absent while creating.
 */
export interface AdminFieldScope<TRecord = unknown> {
  values: Readonly<AdminFormValues>;
  record: TRecord | undefined;
}
export interface AdminFieldComponentProps {
  field: AdminEntityField;
  disabled: boolean;
  onValueChange?: () => void | Promise<void>;
}
export interface AdminEntityField<TRecord = unknown> {
  key: string;
  label: string;
  labelKey?: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "checkbox"
    | "select"
    | "email"
    | "url"
    | "password"
    | "date";
  /** Component binds the registered key through the existing RHF FormProvider. */
  component?: ComponentType<AdminFieldComponentProps>;
  /**
   * Field-level predicates evaluate the erased scope; form-level
   * `canSubmit` receives the typed record when the registration carries a
   * record schema.
   */
  disabled?: boolean | ((scope: AdminFieldScope) => boolean);
  /** Exclude from detail fallback, record projection and palette value editors. */
  sensitive?: boolean;
  autoComplete?: string;
  step?: number | "any";
  minLength?: number;
  minDate?: string;
  maxDate?: string;
  required?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  help?: string;
  options?: readonly { value: string; label: string; labelKey?: string }[];
  /** Derive dependent values when this field changes, e.g. a content locale. */
  // eslint-disable-next-line typescript/method-signature-style -- bivariant erasure, see schema-validated entities docs
  deriveValues?(
    values: AdminFormValues,
    record: TRecord | undefined
  ): Partial<AdminFormValues> | Promise<Partial<AdminFormValues>>;
}
export interface AdminEntityForm<TRecord = unknown> {
  fields: readonly AdminEntityField<TRecord>[];
  /** Transient submission readiness, not authorization. False retains RHF drafts. */
  ready?: Atom<boolean>;
  /** Submit-only eligibility. Fields stay editable; execution rechecks current values. */
  // Method syntax keeps this callback bivariant, so schema-typed
  // registrations erase into AdminEntityDefinition without unchecked casts.
  // eslint-disable-next-line typescript/method-signature-style -- bivariant erasure
  canSubmit?(scope: AdminFieldScope<TRecord>): boolean;
  /** Default detail (list fallback); stay is supported only for updates. */
  afterSave?: "detail" | "list" | "stay";
  /** Default detail for updates, list for creation. */
  cancelDestination?: "detail" | "list";
  /** Schema-library-neutral RHF validation; transformed values reach parseValues. */
  resolver?: Resolver<AdminFormValues>;
  /** Map host validation/transport errors to registered keys; no raw errors are exposed. */
  errors?: (error: unknown) => Readonly<Record<string, string>>;
  defaultValues?: AdminFormValues | (() => AdminFormValues);
  /** Project a complete validated adapter payload into the registered editable fields. */
  // Method syntax keeps this callback bivariant, so schema-typed
  // registrations erase into AdminEntityDefinition without unchecked casts.
  // eslint-disable-next-line typescript/method-signature-style -- bivariant erasure
  readValues?(data: TRecord): AdminFormValues;
}
/** Complete per-view overrides; omitted views fall back to the shared form. */
export interface AdminEntityForms<TRecord = unknown> {
  create?: AdminEntityForm<TRecord>;
  update?: AdminEntityForm<TRecord>;
}
export const resolveAdminEntityForm = (
  definition: { form?: AdminEntityForm; forms?: AdminEntityForms },
  view: "create" | "update"
): AdminEntityForm | undefined => definition.forms?.[view] ?? definition.form;

export const isAdminSensitiveField = (field: AdminEntityField) =>
  field.sensitive === true || field.type === "password";

/** Native flat records need no projection; nested/domain records can supply readValues. */
export const readAdminFormValues = (
  form: AdminEntityForm,
  data?: unknown
): AdminFormValues => {
  const defaults =
    typeof form.defaultValues === "function"
      ? form.defaultValues()
      : form.defaultValues;
  const projected =
    data !== undefined && form.readValues ? form.readValues(data) : data;
  return Object.fromEntries(
    form.fields.map((field) => {
      const value =
        !isAdminSensitiveField(field) &&
        projected &&
        typeof projected === "object" &&
        field.key in projected
          ? Reflect.get(projected, field.key)
          : undefined;
      const fallback =
        defaults?.[field.key] ?? (field.type === "checkbox" ? false : "");
      return [
        field.key,
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
          ? value
          : fallback,
      ];
    })
  );
};
export const isAdminFieldDisabled = (
  field: AdminEntityField,
  scope: AdminFieldScope
) =>
  typeof field.disabled === "function"
    ? field.disabled(scope)
    : field.disabled === true;
export const validateAdminFormFields = (
  definitions: readonly AdminEntityField[],
  owner: string
) => {
  const fields = new Set<string>();
  for (const field of definitions) {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_-]*$/u.test(field.key) ||
      fields.has(field.key) ||
      ["constructor", "prototype", "__proto__"].includes(field.key)
    ) {
      throw new Error(`Invalid or duplicate field ${field.key} for ${owner}`);
    }
    if (
      field.type === "select" &&
      (!field.options?.length ||
        new Set(field.options.map((option) => option.value)).size !==
          field.options.length ||
        field.options.some((option) => !option.value))
    ) {
      throw new Error(`Invalid choices for ${owner}/${field.key}`);
    }
    fields.add(field.key);
  }
};
export const validateAdminEntityForms = (
  definition: { form?: AdminEntityForm; forms?: AdminEntityForms },
  owner: string,
  supportsCreate = true
) => {
  validateAdminFormFields(definition.form?.fields ?? [], owner);
  for (const view of ["create", "update"] as const) {
    const form = resolveAdminEntityForm(definition, view);
    validateAdminFormFields(form?.fields ?? [], `${owner}/${view}`);
    if (
      (form?.afterSave !== undefined &&
        !["detail", "list", "stay"].includes(form.afterSave)) ||
      (form?.cancelDestination !== undefined &&
        !["detail", "list"].includes(form.cancelDestination))
    ) {
      throw new Error(`Invalid form destination for ${owner}/${view}`);
    }
    if (supportsCreate && view === "create" && form?.afterSave === "stay") {
      throw new Error(`Creation cannot stay in its form: ${owner}`);
    }
  }
};

export interface AdminEntityColumn<TRecord = unknown> {
  key: string;
  label: string;
  labelKey?: string;
  /** Default pages pass their view so list previews need not truncate detail content. */
  // Method syntax keeps this callback bivariant, so schema-typed
  // registrations erase into AdminEntityDefinition without unchecked casts.
  // eslint-disable-next-line typescript/method-signature-style -- bivariant erasure
  render(data: TRecord, view?: "list" | "detail"): ReactNode;
}
