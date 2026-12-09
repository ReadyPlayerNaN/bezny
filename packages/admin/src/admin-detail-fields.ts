import type { ComponentType, ReactNode } from "react";
import { createElement } from "react";

import type { AdminEntityForm } from "./admin-entity-fields.js";
import { isAdminSensitiveField } from "./admin-entity-fields.js";

/** Props a detail field component receives for one validated record. */
export interface AdminDetailFieldComponentProps<TRecord, TField> {
  /** The validated record property this field renders. */
  value: TField;
  /** The validated record the detail page is rendering. */
  record: TRecord;
}

/**
 * Per-field override for the default detail page's form-field rows.
 * Provide exactly one of `component` or `render`; registration rejects
 * configurations with both or neither. Components are plain function
 * components mounted by the framework with these props.
 */
export interface AdminDetailFieldOverride<TRecord = unknown, TField = unknown> {
  /**
   * Component reference; the framework mounts it with typed props. Plain
   * function components only — class components are rejected by this
   * signature, matching the framework-owned mounting seam.
   */
  component?: (
    props: AdminDetailFieldComponentProps<TRecord, TField>
  ) => ReactNode;
  render?: (value: TField, record: TRecord) => ReactNode;
}

/**
 * Erased detail field renderer stored on AdminEntityDefinition. Component
 * references are desugared to renderers at registration, closing over the
 * typed record key, so no unchecked value extraction survives.
 */
export interface AdminDetailFieldRenderer {
  // eslint-disable-next-line typescript/method-signature-style -- bivariant erasure
  render(record: unknown): ReactNode;
}

/**
 * Detail field overrides keyed by validated record properties; unknown
 * property names are compile errors. Detail overrides require a statically
 * typed record (annotate the registration's record type for adapter-typed
 * entities); registration re-validates every key against the detail form.
 */
export type AdminDetailFieldOverrides<TRecord> = {
  [K in keyof TRecord & string]?: AdminDetailFieldOverride<TRecord, TRecord[K]>;
};

/** Detail configuration at registration; keys are record properties. */
export interface AdminEntityDetailConfiguration<TRecord = unknown> {
  fields?: AdminDetailFieldOverrides<TRecord>;
}

/** Erased detail configuration stored on AdminEntityDefinition. */
export interface AdminEntityDetail {
  fields?: Record<string, AdminDetailFieldRenderer>;
}

/** Registration inputs the resolver needs to validate detail overrides. */
export interface AdminEntityDetailResolutionOptions<TRecord> {
  /** Detail columns are authoritative; overrides reject them. */
  columns?: readonly unknown[] | undefined;
  /** The effective detail form (`form ?? forms.update`); overrides require it. */
  detailForm?: AdminEntityForm<TRecord> | undefined;
}

const adminDetailFieldRenderer = <TRecord, TField>(
  override: AdminDetailFieldOverride<TRecord, TField>,
  readValue: (record: TRecord) => TField
): AdminDetailFieldRenderer => {
  const { component, render } = override;
  // Selection uses the same callability criteria as the registration
  // exactly-one validation, so mixed malformed configurations fall back to
  // the valid renderer instead of producing an invalid element.
  if (typeof component === "function") {
    const renderComponent = (record: TRecord): ReactNode =>
      createElement(component, { record, value: readValue(record) });
    return { render: renderComponent };
  }
  if (typeof render !== "function") {
    throw new TypeError(
      "Detail field overrides must provide exactly one of component or render."
    );
  }
  const renderOverride = (record: TRecord): ReactNode =>
    render(readValue(record), record);
  return { render: renderOverride };
};

/**
 * Validate and resolve detail field overrides into erased renderers.
 * Overrides restyle individual rows of the detail form-field fallback:
 * columns remain the authoritative detail view, sensitive fields stay
 * excluded, and every override key must match a non-sensitive field of the
 * effective detail form.
 */
export const resolveAdminEntityDetail = <TRecord extends object>(
  entityKey: string,
  detail: AdminEntityDetailConfiguration<TRecord>,
  options: AdminEntityDetailResolutionOptions<TRecord>
): AdminEntityDetail | undefined => {
  const { fields } = detail;
  const overrideKeys = fields === undefined ? [] : Object.keys(fields);
  if (overrideKeys.length === 0) {
    return undefined;
  }
  if (options.columns !== undefined) {
    throw new Error(
      `Detail field overrides require columns to be absent: ${entityKey}`
    );
  }
  const { detailForm } = options;
  if (detailForm === undefined) {
    throw new Error(
      `Detail field overrides require a detail form: ${entityKey}`
    );
  }
  const fieldsByKey = new Map(
    detailForm.fields.map((field) => [field.key, field])
  );
  const resolved: Record<string, AdminDetailFieldRenderer> = {};
  for (const fieldKey of overrideKeys) {
    const field = fieldsByKey.get(fieldKey);
    if (field === undefined) {
      throw new Error(
        `Unknown detail field override ${fieldKey} for ${entityKey}`
      );
    }
    if (isAdminSensitiveField(field)) {
      throw new Error(
        `Sensitive field ${fieldKey} cannot have a detail override: ${entityKey}`
      );
    }
    // Override keys are record properties at compile time
    // (AdminDetailFieldOverrides maps over keyof TRecord); the form-field
    // membership check above validates that the key has a rendered detail
    // row. A record property absent from a delivered record (schema-optional
    // fields) reads as undefined — override renderers receive the property
    // type including that undefined.
    const recordKey = fieldKey as keyof TRecord & string;
    const override = fields?.[recordKey];
    if (override === undefined) {
      continue;
    }
    const usesComponent = typeof override.component === "function";
    const usesRender = typeof override.render === "function";
    if (usesComponent === usesRender) {
      throw new Error(
        `Detail field override ${fieldKey} for ${entityKey} must provide exactly one of component or render`
      );
    }
    resolved[fieldKey] = adminDetailFieldRenderer(
      override,
      (record) => record[recordKey]
    );
  }
  return { fields: resolved };
};
