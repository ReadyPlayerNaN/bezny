# Record-scoped managed forms

## Scope and acceptance boundary

Add optional public managed-input projection from captured target records and provide that same captured single-record context to conditional fields. Preserve static defaults and existing form resolvers/error maps. Capture only the current bounded authoritative page/detail, in target order, without an adapter read or another cache. The framework owns initialization, RHF drafts and request lifetime.

Provide captured origins to managed execution so hosts can compare domain version identity with current authority without hidden form values. Failed-subset retries receive only their original target origins. Refresh/recovery must not overwrite a draft or silently change the record underlying conditional fields. Missing/currently unavailable targets still block writes through existing command revalidation.

Projection errors must produce safe, non-submittable feedback, not an empty form that can overwrite a record. Initialization is synchronous and pure, once per request; cancellation/reopening captures fresh data. Route/query/principal pause, disposal and unmount revoke stale requests and submits. Preserve static-input and sensitive-field behavior, managed partial/full-success recovery and focus ownership.

Test actual application/router/store/RHF/native controls, initialization failure, multi-target ordering and retries, reentrancy, live refresh, error recovery and lifecycle fences. Exercise native browsers in light/dark and LTR/RTL at narrow width, inspect screenshots, and run existing checks/build/types/tests/packaging. Independent final-diff review precedes acceptance. This is private source work: no publication, release tags, dependencies, backend/domain APIs or CI changes.

## Public contract

`AdminActionInput.readValues(context)` optionally projects initial values. The exported `AdminActionInputContext` contains frozen `records` envelopes in the command's canonical target order and `record`, the single target's `data` or `undefined` for a multi-target request. It contains only the current authoritative page/detail, not missing off-page targets or raw adapter objects. Projection is synchronous and evaluated once per opened request, not on keystrokes or refresh. Zero-argument `defaultValues` functions also initialize once per request; existing static inputs keep their defaults rather than implicitly inheriting record data.

```tsx
operation: {
  input: {
    fields: [
      { key: "title", label: "Title" },
      {
        key: "summary", label: "Summary", type: "textarea",
        disabled: ({ record }) => !readDocument(record).hasPublishedVersion,
      },
    ],
    readValues: ({ record }) => {
      const document = readDocument(record);
      return { title: document.title, summary: document.summary ?? "" };
    },
  },
  execute: async (scope, values, request) => {
    const origin = readDocument(request.initialRecords?.[0]?.data);
    // Compare the captured revision with current domain authority before writing.
    await updateDocument(scope.ids[0], values, origin.revision, request.signal);
    return { message: "Document updated." };
  },
}
```

`readDocument` and `updateDocument` above are host domain boundaries. The host must validate opaque data and authorize every write on its backend. Captured data is **not** current authorization or automatic domain-version conflict detection.

Conditional fields and mapped-error focus use the same captured single `record`. For multiple targets `record` is undefined; the projection may aggregate `records` explicitly rather than guessing the first member. Membership and availability are still revalidated from current authority before each execution. Refresh/recovery preserves the old draft/context; close and reopen to initialize from a newer record.

The exported `AdminActionExecutionRequest` adds optional `initialRecords` to the existing adapter request. Framework-managed execution always supplies frozen original envelopes filtered to that execution's targets (including failed-subset retry). The property remains optional for compatibility with existing direct host calls. The session does not cache form values or operation results. Never return secrets in adapter records; password/sensitive fields are not prefilled by record projection, and unregistered projected keys are discarded.

Thrown/invalid/async projections show safe non-submittable feedback. Unsupported async rejection is observed but never applied; Cancel/reopen is the initialization recovery path. Reentrant callbacks cannot publish a request after revoking authority or replace a request they opened. Each request has its own form identity, including batched close/reopen on the same action. Existing managed cancellation, read-only recovery, route/query/principal pause/disposal and focus-lease rules still apply.

## Validation evidence

Local evidence is retained under `.tmp/record-scoped-actions/`. The initial 20-case contract suite against the previous implementation produced 19 desired failures and one passing static-input control (`red-final.log`); the implemented source passed all 20 (`green-final.log`). Two additional cases reject nested and non-finite projected values rather than silently falling back to writable defaults. That suite passed 22 cases (`green-review.log`); the final suite including the review regression passes **23 cases** (`reentrant-validation-green.log`). Earlier infrastructure/type/format and fixture failures are retained separately. The fixture was corrected to use the command's canonical target order and a valid page-size/page transition rather than an out-of-range page that the router correctly clamps. No timeout was increased.

Final `pnpm check`, `pnpm build`, `pnpm typecheck`, and `pnpm test --concurrency=1` pass (`check-reentrant.log`, `build-reentrant.log`, `types-reentrant.log`, `test-reentrant.log`). Admin executes freshly: **512 tests / 37 files**. The unchanged Base gates include 311 unit and 58 composed-build tests; Demo passes 83 tests per route configuration. Some unchanged tasks are cached, as recorded in each log.

All **188 serialized browser tests** pass again after the review fix in `browser-reentrant.log`, including four new public-entrypoint cases. These cover projected defaults and sensitive exclusion, draft stability, native keyboard submission, mapped-error focus, committed-write read-only recovery, captured execution origin, close/reopen conditional fields and return focus at 390px in light/dark and LTR/RTL. The parent inspected all four `profile-*.png` screenshots in `.tmp/record-scoped-actions-browser/`: readable fields/error feedback, correct directional layout and unclipped dialog controls. Packaging suites pass **17 tests** (`packaging-reentrant.log`). No release was performed. Private artifact adoption is a separate subsequent gate, not established by source or browser verification.

Independent source/log review `e2c8a0bb-db4d-40f7-b073-c001c10d210c` returned OK with notes and one P2 finding: final availability validation could synchronously open another request after the empty-request check, which the outer request then overwrote. The new runtime/native-form regression reproduces this (`reentrant-validation-red.log`: expected replacement Beta, received outer Alpha). Publication now checks the request atom again immediately after the callback. The passing regression also verifies the replacement execution target and captured origin, two initializations and exactly one initial read plus one post-write refresh. All existing gates were rerun above. Independent revalidation `58083048-eed8-4ef7-a88f-95e1e35e5dbf` closed the P2 and returned **OK**, no issues, for the final upstream source diff (`.tmp/record-scoped-actions/review-final.md`). The reviewer inspected sources/logs, not independent execution or screenshots. Private artifact adoption remains a separate gate.
