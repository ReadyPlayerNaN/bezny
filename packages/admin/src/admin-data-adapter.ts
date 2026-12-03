import type { Atom } from "jotai";
import type { ComponentType } from "react";

import { resolveAdminEntityDetail } from "./admin-detail-fields.js";
import type {
  AdminEntityDetail,
  AdminEntityDetailConfiguration,
} from "./admin-detail-fields.js";
import type {
  AdminEntityForm,
  AdminEntityForms,
  AdminEntityColumn,
  AdminRegisteredEntityForm,
  AdminRegisteredEntityForms,
  AdminRegisteredEntityColumn,
} from "./admin-entity-fields.js";
import type {
  AdminEntityAction,
  AdminRecordReference,
} from "./admin-entity-model.js";
import { parseAdminRecord } from "./admin-record-schema.js";
import type {
  AdminRecordSchema,
  AdminRecordSchemaInput,
  AdminRecordSchemaOutput,
} from "./admin-record-schema.js";
import type { AdminReferenceFilterSource } from "./admin-reference-filter-model.js";
import type {
  AdminSortingDefinition,
  AdminSortRule,
} from "./admin-sort-model.js";

export type {
  AdminSortingDefinition,
  AdminSortRule,
  AdminSortField,
} from "./admin-sort-model.js";

export type {
  AdminFilterReference,
  AdminReferenceFilterRequest,
  AdminReferenceFilterSource,
} from "./admin-reference-filter-model.js";

export type {
  AdminEntityField,
  AdminEntityForm,
  AdminEntityForms,
  AdminEntityColumn,
  AdminRegisteredEntityField,
  AdminRegisteredEntityForm,
  AdminRegisteredEntityForms,
  AdminRegisteredEntityColumn,
  AdminFormValues,
  AdminFieldScope,
  AdminFieldComponentProps,
} from "./admin-entity-fields.js";

export type {
  AdminRecordSchema,
  AdminRecordSchemaInput,
  AdminRecordSchemaOutput,
} from "./admin-record-schema.js";

export type {
  AdminDetailFieldComponentProps,
  AdminDetailFieldOverride,
  AdminDetailFieldOverrides,
  AdminDetailFieldRenderer,
  AdminEntityDetail,
  AdminEntityDetailConfiguration,
} from "./admin-detail-fields.js";

export { parseAdminRecord } from "./admin-record-schema.js";

export {
  encodeAdminFilterSelection,
  decodeAdminFilterSelection,
} from "./admin-filter-values.js";

export type AdminFilterValues = Readonly<Record<string, string>>;
export interface AdminListQuery {
  /** Ordered rules for entities with registered sorting; empty explicitly means no sorting. */
  sort?: readonly AdminSortRule[];
  page: number;
  pageSize: number;
  filters: AdminFilterValues;
  locale: string;
}
export interface AdminAdapterRequest {
  signal: AbortSignal;
  locale?: string;
  routeScope?: string;
}
/** Opaque starting detail for domain concurrency checks; not current authority. */
export interface AdminMutationRequest extends AdminAdapterRequest {
  initialRecord?: unknown;
}
export interface AdminListResult<TRecord> {
  items: readonly TRecord[];
  total: number;
}

/** Explicit authority/data loss. A failed read carrying this error must discard retained UI data. */
export class AdminDataUnavailableError extends Error {
  constructor(message = "Data is no longer available.") {
    super(message);
    this.name = "AdminDataUnavailableError";
  }
}

export interface AdminSubscriptionFailureOptions {
  /** The stream is an authoritative data source, not only a notification channel. */
  dataUnavailable?: boolean;
}

/** Entity-wide invalidation notifications, not unvalidated record patches. */
export interface AdminSubscriptionObserver {
  onChange: () => void;
  /** Terminal stream/setup failure. Reconnect internally or report failure, not both. */
  onError: (error: unknown, options?: AdminSubscriptionFailureOptions) => void;
}
export type AdminEntitySubscription = (
  observer: AdminSubscriptionObserver,
  request: AdminAdapterRequest
) => () => void;

/**
 * Cheap staleness probe for already rendered data. Resolve `true` when the
 * backend may differ from what this connection recently delivered (or when in
 * doubt), `false` when the rendered data is still current. The session runs
 * the probe only for the active entity/locale lease in response to change
 * notifications; a "fresh" result leaves cached pages untouched.
 */
export type AdminStalenessCheck = (
  request: AdminAdapterRequest
) => Promise<boolean>;

/** Data belongs to an adapter/backend, not a permanently registered collection atom. */
export interface AdminCollectionAdapter<TRecord, TValues> {
  list: (
    query: AdminListQuery,
    request: AdminAdapterRequest
  ) => Promise<AdminListResult<TRecord>>;
  /** Omit for a collection with no record-detail capability. */
  get?: (id: string, request: AdminAdapterRequest) => Promise<TRecord | null>;
  create?: (values: TValues, request: AdminAdapterRequest) => Promise<TRecord>;
  /** Return undefined only after the backend acknowledges the write; reads remain session-owned. */
  update?: (
    id: string,
    values: TValues,
    request: AdminMutationRequest
  ) => Promise<TRecord | undefined>;
  remove?: (
    ids: readonly string[],
    request: AdminAdapterRequest
  ) => Promise<void>;
  /** Optional entity-wide stream. Return an idempotent synchronous unsubscribe. */
  subscribe?: AdminEntitySubscription;
  /** Optional cheap staleness probe enabling the background data check state. */
  check?: AdminStalenessCheck;
  dispose?: () => void;
}
/** Detail-capable adapter; retains its original required get contract. */
export interface AdminDataAdapter<
  TRecord,
  TValues,
> extends AdminCollectionAdapter<TRecord, TValues> {
  get: (id: string, request: AdminAdapterRequest) => Promise<TRecord | null>;
}
export interface AdminRecordEnvelope<
  TRecord = unknown,
> extends AdminRecordReference {
  data: TRecord;
}
/** Opaque backend presentation hints; never an authorization grant. */
export interface AdminMutationScope<TRecord = unknown> {
  view: "create" | "update";
  /** The validated current record when updating; absent while creating. */
  record?: AdminRecordEnvelope<TRecord>;
}
export interface AdminEntityAdapter {
  list: (
    query: AdminListQuery,
    request: AdminAdapterRequest
  ) => Promise<AdminListResult<AdminRecordEnvelope>>;
  get?:
    | ((
        id: string,
        request: AdminAdapterRequest
      ) => Promise<AdminRecordEnvelope | null>)
    | undefined;
  create?: (
    values: unknown,
    request: AdminAdapterRequest
  ) => Promise<AdminRecordEnvelope>;
  /** A fulfilled undefined result acknowledges the update without inventing a record. */
  update?: (
    id: string,
    values: unknown,
    request: AdminMutationRequest
  ) => Promise<AdminRecordEnvelope | undefined>;
  remove?: AdminDataAdapter<unknown, unknown>["remove"];
  subscribe?: AdminEntitySubscription;
  check?: AdminStalenessCheck;
  dispose?: () => void;
}
export interface AdminFilterDefinition {
  type?: "text" | "number" | "date";
  min?: number;
  max?: number;
  step?: number | "any";
  minDate?: string;
  maxDate?: string;
  maxLength?: number;
  /** This lower bound must not exceed the named number/date upper bound. */
  before?: string;
  /** Async options and selected-label resolution; mutually exclusive with static options. */
  reference?: AdminReferenceFilterSource;
  /** Multi-choice values use the public bounded JSON-selection codec. */
  multiple?: boolean;
  key: string;
  label: string;
  labelKey?: string;
  options?: readonly { value: string; label: string; labelKey?: string }[];
}
export interface AdminEntityCategory {
  key: string;
  label: string;
  labelKey?: string;
}
export interface AdminEntityDefinition {
  key: string;
  label: string;
  singularLabel: string;
  labelKey?: string;
  singularLabelKey?: string;
  /** Sidebar category path, ordered from the outermost to the innermost group. */
  category?: readonly AdminEntityCategory[];
  /** Opt out of discovery reactively. Does not authorize or deny direct routes. */
  discoverable?: Atom<boolean>;
  adapter: AdminEntityAdapter;
  /**
   * Registered record schema. `defineAdminEntity` validates every adapter
   * response against it at the normalization boundary; absent schemas leave
   * the adapter as the sole record authority.
   */
  recordSchema?: AdminRecordSchema | undefined;
  /** Shared form, also used for detail fallback when columns are absent. */
  form?: AdminRegisteredEntityForm | undefined;
  /** Per-field overrides for the default detail page's form-field rows. */
  detail?: AdminEntityDetail | undefined;
  /** Complete create/update overrides, not shallow merges with form. */
  forms?: AdminRegisteredEntityForms | undefined;
  columns?: readonly AdminRegisteredEntityColumn[] | undefined;
  screens?: {
    list?: ComponentType;
    create?: ComponentType;
    detail?: ComponentType;
    update?: ComponentType;
  };
  /** Changes to these sources re-evaluate the stock mutation affordances. */
  mutationAvailabilityDependencies?: readonly Atom<unknown>[];
  /** Pure presentation callback. Omission preserves stock mutation availability. */
  // eslint-disable-next-line typescript/method-signature-style -- bivariant erasure, see schema-validated entities docs
  isMutationAvailable?(scope: AdminMutationScope): boolean;
  actions?: readonly AdminEntityAction[];
  filters?: readonly AdminFilterDefinition[];
  sorting?: AdminSortingDefinition;
  pageSize?: number;
}
/**
 * Schema-less registration: adapters keep delivering `TRecord` directly and
 * remain the sole record authority. `recordSchema` stays unset so a schema
 * can never be silently ignored by this overload.
 */
export type AdminEntityConfiguration<TRecord, TValues> = Omit<
  AdminEntityDefinition,
  | "adapter"
  | "recordSchema"
  | "form"
  | "forms"
  | "columns"
  | "detail"
  | "isMutationAvailable"
> & {
  recordSchema?: undefined;
  adapter: AdminCollectionAdapter<TRecord, TValues>;
  reference: (record: TRecord) => AdminRecordReference;
  parseValues: (values: unknown) => TValues;
  form?: NoInfer<AdminEntityForm<TRecord>> | undefined;
  forms?: NoInfer<AdminEntityForms<TRecord>> | undefined;
  columns?: NoInfer<readonly AdminEntityColumn<TRecord>[]> | undefined;
  detail?: NoInfer<AdminEntityDetailConfiguration<TRecord>> | undefined;
  isMutationAvailable?:
    | NoInfer<(scope: AdminMutationScope<TRecord>) => boolean>
    | undefined;
};

/**
 * Schema-backed registration: the record schema is the source of truth for
 * entity records. Adapters deliver the schema's input type; every adapter
 * response is validated at the normalization boundary and registration
 * callbacks receive the schema's output type. `parseValues` remains
 * responsible for submitted mutation values, which need not share the
 * record structure.
 */
export type AdminSchemaBackedEntityConfiguration<
  S extends AdminRecordSchema,
  TValues,
> = Omit<
  AdminEntityDefinition,
  | "adapter"
  | "recordSchema"
  | "form"
  | "forms"
  | "columns"
  | "detail"
  | "isMutationAvailable"
> & {
  recordSchema: S;
  adapter: AdminCollectionAdapter<AdminRecordSchemaInput<S>, TValues>;
  reference: (record: AdminRecordSchemaOutput<S>) => AdminRecordReference;
  parseValues: (values: unknown) => TValues;
  form?: NoInfer<AdminEntityForm<AdminRecordSchemaOutput<S>>> | undefined;
  forms?: NoInfer<AdminEntityForms<AdminRecordSchemaOutput<S>>> | undefined;
  columns?:
    | NoInfer<readonly AdminEntityColumn<AdminRecordSchemaOutput<S>>[]>
    | undefined;
  detail?:
    | NoInfer<AdminEntityDetailConfiguration<AdminRecordSchemaOutput<S>>>
    | undefined;
  isMutationAvailable?:
    | NoInfer<
        (scope: AdminMutationScope<AdminRecordSchemaOutput<S>>) => boolean
      >
    | undefined;
};

/** Registration input after overload resolution, before schema inference. */
interface AdminEntityRegistration<
  TAdapterRecord,
  TRecord,
  TValues,
> extends Omit<
  AdminEntityDefinition,
  | "adapter"
  | "recordSchema"
  | "form"
  | "forms"
  | "columns"
  | "detail"
  | "isMutationAvailable"
> {
  readonly recordSchema?: AdminRecordSchema<unknown, TRecord> | undefined;
  readonly adapter: AdminCollectionAdapter<TAdapterRecord, TValues>;
  readonly reference: (record: TRecord) => AdminRecordReference;
  readonly parseValues: (values: unknown) => TValues;
  readonly form?: AdminEntityForm<TRecord> | undefined;
  readonly forms?: AdminEntityForms<TRecord> | undefined;
  readonly columns?: readonly AdminEntityColumn<TRecord>[] | undefined;
  readonly detail?: AdminEntityDetailConfiguration<TRecord> | undefined;
  readonly isMutationAvailable?:
    | ((scope: AdminMutationScope<TRecord>) => boolean)
    | undefined;
}

/** Wrap one validated record in its reference envelope, rejecting reserved IDs. */
const buildAdminRecordEnvelope = <TRecord>(
  entityKey: string,
  reference: (record: TRecord) => AdminRecordReference,
  data: TRecord
): AdminRecordEnvelope => {
  const record = reference(data);
  if (
    typeof record.id !== "string" ||
    !record.id ||
    record.id.toLowerCase() === "create" ||
    typeof record.label !== "string"
  ) {
    throw new Error(
      `Invalid or reserved record ID for ${entityKey}: ${record.id}`
    );
  }
  return { ...record, data };
};

/** Reject structurally impossible list results before validating records. */
const validateAdminListResult = <TRecord>(
  entityKey: string,
  query: AdminListQuery,
  result: AdminListResult<TRecord>
): void => {
  if (
    !Number.isSafeInteger(result.total) ||
    result.total < 0 ||
    result.items.length > query.pageSize ||
    result.items.length > result.total
  ) {
    throw new Error(`Invalid list result from ${entityKey} adapter`);
  }
};

/** Custom screens need the matching mutation adapters. */
const validateAdminMutationScreens = (
  definition: Pick<AdminEntityDefinition, "key" | "screens">,
  adapter: Pick<AdminEntityAdapter, "create" | "update">
): void => {
  if (definition.screens?.create && !adapter.create) {
    throw new Error(
      `Create screen requires a create adapter: ${definition.key}`
    );
  }
  if (definition.screens?.update && !adapter.update) {
    throw new Error(
      `Update screen requires an update adapter: ${definition.key}`
    );
  }
};

/**
 * Normalize one adapter behind the entity boundary. Every record leaving
 * the adapter passes through `readRecord` before `envelope`, so schema
 * validation happens exactly once per delivered record, for the entity's
 * whole lifetime.
 */
/** Re-attach strictly typed registration members onto the erased definition. */
const withAdminRegistrationMembers = <TRecord extends object>(
  registered: AdminEntityDefinition,
  members: {
    form?: AdminEntityForm<TRecord> | undefined;
    forms?: AdminEntityForms<TRecord> | undefined;
    columns?: readonly AdminEntityColumn<TRecord>[] | undefined;
    isMutationAvailable?:
      | ((scope: AdminMutationScope<TRecord>) => boolean)
      | undefined;
  }
): AdminEntityDefinition => ({
  ...registered,
  ...(members.form === undefined ? {} : { form: members.form }),
  ...(members.forms === undefined ? {} : { forms: members.forms }),
  ...(members.columns === undefined ? {} : { columns: members.columns }),
  ...(members.isMutationAvailable === undefined
    ? {}
    : { isMutationAvailable: members.isMutationAvailable }),
});

const registerAdminEntityDefinition = <
  TAdapterRecord,
  TRecord extends object,
  TValues,
>(
  registration: AdminEntityRegistration<TAdapterRecord, TRecord, TValues>,
  readRecord: (data: TAdapterRecord) => Promise<TRecord>
): AdminEntityDefinition => {
  const {
    recordSchema,
    adapter,
    reference,
    parseValues,
    detail,
    form,
    forms,
    columns,
    isMutationAvailable,
    ...definition
  } = registration;
  const envelope = (data: TRecord): AdminRecordEnvelope =>
    buildAdminRecordEnvelope(definition.key, reference, data);
  const readEnvelope = async (
    data: TAdapterRecord
  ): Promise<AdminRecordEnvelope> => {
    const record = await readRecord(data);
    return envelope(record);
  };
  const hasDetail = typeof adapter.get === "function";
  const create = adapter.create?.bind(adapter);
  const update = adapter.update?.bind(adapter);
  const remove = adapter.remove?.bind(adapter);
  const dispose = adapter.dispose?.bind(adapter);
  const subscribe = adapter.subscribe?.bind(adapter);
  const check = adapter.check?.bind(adapter);
  const normalized: AdminEntityAdapter = {
    ...(hasDetail
      ? {
          get: async (id: string, request: AdminAdapterRequest) => {
            if (!adapter.get) {
              throw new Error(`Detail unavailable: ${definition.key}`);
            }
            const record = await adapter.get(id, request);
            if (record === null) {
              return null;
            }
            const result = await readEnvelope(record);
            if (result.id !== id) {
              throw new Error(
                `Adapter returned the wrong record for ${definition.key}/${id}`
              );
            }
            return result;
          },
        }
      : {}),
    list: async (query, request) => {
      const result = await adapter.list(query, request);
      validateAdminListResult(definition.key, query, result);
      const items = await Promise.all(result.items.map(readEnvelope));
      if (new Set(items.map((item) => item.id)).size !== items.length) {
        throw new Error(`Duplicate record ID for ${definition.key}`);
      }
      return { items, total: result.total };
    },
    ...(create
      ? {
          create: async (values: unknown, request: AdminAdapterRequest) =>
            readEnvelope(await create(parseValues(values), request)),
        }
      : {}),
    ...(update
      ? {
          update: async (
            id: string,
            values: unknown,
            request: AdminMutationRequest
          ) => {
            const record = await update(id, parseValues(values), request);
            if (record === undefined) {
              return;
            }
            const result = await readEnvelope(record);
            if (result.id !== id) {
              throw new Error(
                `Adapter updated the wrong record for ${definition.key}/${id}`
              );
            }
            return result;
          },
        }
      : {}),
    ...(remove ? { remove } : {}),
    ...(subscribe ? { subscribe } : {}),
    ...(check ? { check } : {}),
    ...(dispose ? { dispose } : {}),
  };
  validateAdminMutationScreens(definition, normalized);
  const resolvedDetail =
    detail === undefined
      ? undefined
      : resolveAdminEntityDetail<TRecord>(definition.key, detail, {
          columns,
          detailForm: form ?? forms?.update,
        });
  const registered: AdminEntityDefinition = {
    ...definition,
    ...(recordSchema ? { recordSchema } : {}),
    ...(resolvedDetail === undefined ? {} : { detail: resolvedDetail }),
    adapter: normalized,
  };
  return withAdminRegistrationMembers(registered, {
    columns,
    form,
    forms,
    isMutationAvailable,
  });
};

/**
 * Register an entity. With a `recordSchema`, the schema drives record
 * typing and validates every adapter response; without one, the existing
 * adapter-typed registration applies unchanged.
 */
export function defineAdminEntity<S extends AdminRecordSchema, TValues>(
  configuration: AdminSchemaBackedEntityConfiguration<S, TValues>
): AdminEntityDefinition;
export function defineAdminEntity<TRecord, TValues>(
  configuration: AdminEntityConfiguration<TRecord, TValues>
): AdminEntityDefinition;
export function defineAdminEntity<TRecord extends object, TValues>(
  configuration:
    | AdminEntityConfiguration<TRecord, TValues>
    | AdminSchemaBackedEntityConfiguration<
        AdminRecordSchema<unknown, TRecord>,
        TValues
      >
): AdminEntityDefinition {
  if (configuration.recordSchema === undefined) {
    return registerAdminEntityDefinition(configuration, (data) =>
      Promise.resolve(data)
    );
  }
  const { recordSchema, key } = configuration;
  return registerAdminEntityDefinition(configuration, (data) =>
    parseAdminRecord(recordSchema, data, key)
  );
}
