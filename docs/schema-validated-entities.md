# Schema-validated entity registration

Status: authorized implementation; source slices only (no release batch).

## Contract

`@bezny/admin` entity registration accepts a record schema so one declaration is the reusable source of truth for runtime validation and compile-time type inference. Display callbacks stop receiving `unknown` records and applications stop re-parsing records at every render. Record schemas are distinct from mutation schemas: backend records need not mirror submitted form values.

## Design decisions

- **Schema contract without a schema dependency.** `AdminRecordSchema` mirrors the Standard Schema v1 surface (`~standard.types` plus `validate`) in `admin-record-schema.ts`. Zod (≥ 3.24, 4.x), Valibot and ArkType schemas satisfy it structurally; `@bezny/admin` ships no schema dependency. Applications add their own (`zod` is a dev dependency of the admin tests and a direct dependency of the demo).
- **Registration contract.** `defineAdminEntity` is overloaded: `AdminSchemaBackedEntityConfiguration<S, TValues>` requires `recordSchema` and types the adapter with `AdminRecordSchemaInput<S>`; the existing `AdminEntityConfiguration<TRecord, TValues>` gains `recordSchema?: undefined` so a schema can never be silently ignored by the schema-less overload. `parseValues` stays required — dropping it would pass unchecked values to mutations.
- **Validation boundary.** Records enter only through `list`, `get`, `create` and `update`, so `defineAdminEntity`'s normalization validates each delivered record via `parseAdminRecord` before envelope wrapping. `subscribe` is entity-wide invalidation (no record payloads) and `check` returns a boolean; neither validates. The schema is stored on the returned definition and the boundary validates for the entity's lifetime, not only at registration.
- **Failure channel.** A schema-invalid record is an adapter contract violation: a plain `Error` naming the entity and failing paths. It is deliberately not `AdminDataUnavailableError`, which the data session treats as authoritative data loss and uses to discard retained pages; existing semantics for both channels are unchanged.
- **Input/output split.** Adapters deliver `z.input`-shaped raw records; the boundary stores `z.output` on `AdminRecordEnvelope.data`; callbacks see the output type. Transforms, defaults and refinements (including asynchronous ones) work through this split.
- **Erasure without casts.** `AdminEntityDefinition` stays erased. Typed configurations erase through method-signature bivariance (`render`, `canSubmit`, `readValues`, `deriveValues`, `isMutationAvailable` are declared as methods), which is what makes typed configs assignable to the erased boundary without `as`. Deferred-generic callback positions use `NoInfer` so record inference flows from the adapter and `reference` only — erased form annotations otherwise poison `TRecord` with `unknown` candidates.
- **Scope records are honest.** `AdminFieldScope.record` is `TRecord | undefined` because creation has no record; `readValues` and column renders never receive `undefined` (the framework guards both). Field-level `disabled` predicates keep the erased scope since the `boolean | fn` union cannot be a method; form-level `canSubmit` is the typed seam.

## Acceptance

- Record schemas register, are stored on the definition (`recordSchema`), and validate every adapter response at the normalization boundary; valid records carry schema output types in all enumerated callbacks.
- Invalid records reject with plain `Error`s at the boundary; runtime tests assert the failure channel is not `AdminDataUnavailableError` and cover list/get/create/update, transforms, async refinements and the unchanged schema-less path.
- Compile-time tests (`test/admin-entity-schema-registration.test-d.ts`, executed by the existing `tsc --noEmit` typecheck — the repo's first type-test convention, `.test-d.ts` is excluded from vitest's glob) assert inference of output types and rejection of incompatible types: unknown properties in `reference`/`render`, adapter records violating the schema input type.
- Demo registrations use per-resource schemas end to end; `parseEditorialRecord`/`isEditorialRecord` are deleted, display callbacks read typed records directly, and `parseEditorialValues` continues to govern mutation values (records carry relationships/localized content that values never do).
- Existing data-session, routing, form and mutation guarantees remain intact: the entire pre-existing admin and demo suites pass unchanged after the registration-core slices.
- Public documentation: [record schemas in ENTITIES.md](../packages/admin/ENTITIES.md#record-schemas).

## Compatibility investigation

Before changing public contracts, the schema-less path was verified against the full pre-existing suites: after the registration-core change, all 634 then-existing admin tests and the demo suite passed unchanged, with no signature changes to `defineAdminEntity`, `AdminEntityConfiguration` or `AdminEntityDefinition` consumers (the configuration type only added optional members). Two existing tests surfaced an inference regression risk — erased form annotations feeding contravariant `unknown` candidates into `TRecord` — resolved with `NoInfer` rather than test edits.

## Validation

Per-slice root lint/format (ultracite), builds, `tsc --noEmit` typechecks (including the new type tests), admin 645 tests and demo 90 tests (two configurations) all pass at each commit. Zod 4.6.7; its vendored Standard Schema types required `AdminRecordSchemaValidation.types` to stay optional and the success discriminator to be `"value" in result`, since success results may carry `issues?: undefined`.

Outstanding by design: the motivating per-field detail override (`detail.fields.status.render`) is enabled by this architecture but not implemented — detail rendering remains a separate slice, as do publication and consumer adoption.
