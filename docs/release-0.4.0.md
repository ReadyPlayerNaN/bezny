# 0.4.0: form transitions and retained reloads

## Scope

The operator authorized publication after correction and verification. This release contains the unpublished native-form prerequisites after 0.3.4, followed by live confirmation availability, synchronous form transitions, independent submit eligibility and same-resource reload retention. See [acceptance and evidence](form-transitions-refresh.md) and [form contracts](../packages/admin/DEFAULT-PAGES.md).

Both libraries retain the existing tag-derived packaging mechanism and exact Admin-to-Base release dependency. Source manifests, dependencies and CI configuration are unchanged. The release stays on the isolated `fix/form-transitions-refresh` branch; master and consumer worktrees are not changed.

## Upgrade notes

Same-resource data can remain renderable with `status: "ready"` while `refreshing` is true or `error` is present. Custom mutation controls must use `isAdminDataFresh` from `@bezny/admin/data`, not raw ready status. `adminDataReadStatus` supplies effective loading/error state for recovery. Initial loads, resource replacement and authority revocation still clear content. Adapters explicitly report read-side authority loss with `AdminDataUnavailableError`; hosts must still pause protected runtimes on logout or principal/client replacement. See [data freshness](../packages/admin/ENTITIES.md#retained-data-and-read-freshness).

Native and managed forms lock before asynchronous validation, expose activated-control progress, and exclude conflicting form controls. `canSubmit` affects submission without disabling field editing. Open confirmations follow current target availability. Ordinary reload failures retain focus and drafts; acknowledged writes recover reads/navigation without replay. Native stay-after-save rebases only from a canonical read, including recovery that finishes before subscriptions attach.

## Validation

- Frozen dependency installation; workspace build, typecheck and `pnpm check` passed.
- Root test tasks passed; package suites also ran fresh: Base 314 unit + 58 Node tests, Admin 586 tests and build smoke, Demo 83 tests in each of two routing configurations.
- Final complete browser matrix: **288/288**, with keyboard, narrow light/dark and LTR/RTL coverage.
- Existing packaging tests: **17/17**. Public runtime exports for freshness, effective read status, reload boundary and authority-loss error were checked from the built output.

Evidence is retained in `.artifacts/reload-*` and `.artifacts/release-*`. Local test processes used eight-core CPU affinity (`taskset -c 0-7`) and serialized workspace/browser tasks. Earlier unbounded unit runs hit 5000 ms timeouts; a later browser run hit the existing native file-chooser timeout. The final complete bounded runs passed without assertion or timeout changes; this release does not claim to fix that chooser flake.

A full browser run also exposed `ENOTEMPTY` during Chromium profile removal after the test's application assertions completed. Commit `79c5fff` adds bounded filesystem cleanup retries after browser exit, not test retries. The demo browser passed three targeted runs and the final complete matrix. Failed-run evidence is retained.

## Delivery

Version 0.4.0 is selected because the retained-snapshot contract changes how custom mutation controls interpret ready status. Publication uses the existing release workflow from immutable tag `v0.4.0`; registry delivery must be verified separately before being reported as complete. Consumer adoption and whole-admin conversion are not established by this framework release.
