/**
 * Structural contract for entity record schemas, mirroring the Standard
 * Schema v1 specification. Zod (>= 3.24, 4.x), Valibot and ArkType schemas
 * satisfy it structurally, so registrations never depend on a schema
 * library: applications pick their own and hand the schema to
 * `defineAdminEntity`.
 */

/** One keyed step of a rejected value's location inside the record. */
export interface AdminRecordSchemaPathSegment {
  readonly key: PropertyKey;
}

/** A single schema violation reported for a record. */
export interface AdminRecordSchemaIssue {
  readonly message: string;
  readonly path?:
    | readonly (PropertyKey | AdminRecordSchemaPathSegment)[]
    | undefined;
}

/** Outcome of validating one record against a record schema. */
export type AdminRecordSchemaResult<TOutput> =
  | { readonly value: TOutput }
  | { readonly issues: readonly AdminRecordSchemaIssue[] };

/**
 * Raw and validated record types a schema distinguishes. Schemas with
 * transformations or defaults declare different input and output types:
 * adapters deliver the input type, validated records carry the output type.
 */
export interface AdminRecordSchemaTypes<TInput, TOutput> {
  readonly input: TInput;
  readonly output: TOutput;
}

/** Standard Schema v1 validation surface exposed by a schema library. */
export interface AdminRecordSchemaValidation<TInput, TOutput> {
  readonly version: 1;
  readonly types?: AdminRecordSchemaTypes<TInput, TOutput> | undefined;
  validate: (
    value: unknown
  ) =>
    | AdminRecordSchemaResult<TOutput>
    | Promise<AdminRecordSchemaResult<TOutput>>;
}

/**
 * Contract an entity record schema must satisfy. Backends deliver the
 * input type; registration callbacks receive the validated output type.
 */
export interface AdminRecordSchema<TInput = unknown, TOutput = TInput> {
  readonly "~standard": AdminRecordSchemaValidation<TInput, TOutput>;
}

/** Raw record type an adapter delivers before schema validation. */
export type AdminRecordSchemaInput<S extends AdminRecordSchema> = NonNullable<
  S["~standard"]["types"]
>["input"];

/** Validated record type the admin boundary hands to registration callbacks. */
export type AdminRecordSchemaOutput<S extends AdminRecordSchema> = NonNullable<
  S["~standard"]["types"]
>["output"];

const describeAdminRecordIssuePath = (
  path: readonly (PropertyKey | AdminRecordSchemaPathSegment)[] | undefined
): string =>
  (path ?? [])
    .map((segment) =>
      typeof segment === "object" && segment !== null
        ? String(segment.key)
        : String(segment)
    )
    .join(".");

const describeAdminRecordIssues = (
  issues: readonly AdminRecordSchemaIssue[]
): string =>
  issues
    .map(({ message, path }) => {
      const location = describeAdminRecordIssuePath(path);
      return location ? `${location}: ${message}` : message;
    })
    .join("; ");

/**
 * Validate one backend record against the registered schema. A rejected
 * record is an adapter contract violation: it throws a plain `Error`
 * describing the failing paths, never `AdminDataUnavailableError`, so the
 * data session treats it like every other boundary error.
 */
export const parseAdminRecord = async <TRecord>(
  schema: AdminRecordSchema<unknown, TRecord>,
  data: unknown,
  owner: string
): Promise<TRecord> => {
  const result = await schema["~standard"].validate(data);
  if (!("value" in result)) {
    throw new Error(
      `Invalid ${owner} record returned by the adapter: ${describeAdminRecordIssues(result.issues)}`
    );
  }
  return result.value;
};
