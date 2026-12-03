# Native list-row action return focus

## Boundary recorded before implementation

Downstream Joober's registered User list actions reproduce four light/dark browser failures: ordinary Cancel restores the native row, but after an acknowledged write and read-only recovery replaces ready list content, Cancel loses that origin. Independent source review confirms the detail-trigger replacement registry does not register native list rows. Joober's `docs/adr/bezny-admin-interface.md` records the operator's instruction to continue this bounded correction and the migration.

Extend native origin registration to exact record-keyed list row refs. Add only minimal public Base ref forwarding needed to expose the existing native fieldset; preserve Radix ref composition and close-auto-focus. Preserve explicit resolver precedence and all existing detail origins and action lifetimes. Identify the row that actually opened the context menu, including a selected row other than the first selected ID. No document-wide query or first-row guess for the registered native recovery path; retain legacy custom-row capture outside it for compatibility. Reordered rows retain identity; missing, ambiguous, detached and foreign-session origins fail closed.

Prove real runtime/router/store behavior and serialized light/dark LTR/RTL browsers: ordinary Cancel/Escape, successful replacement, repeated read-only recovery without write replay, reorder, missing/duplicate origins, independent sessions, explicit resolvers, and route/query/locale/pause/disposal revocation. Retain existing detail regressions. Review independently before source acceptance; downstream retains its four failing assertions for private-build adoption.

Non-goals: public styling changes, headers, focus timers, consumer workarounds, primary record retention, dependencies, backend or permission changes, CI, publication or tags. Build/adopt only a commit-derived private package after source acceptance.

## Implementation and validation

`EntityRowData` and `SelectableRowProps` expose an optional native fieldset `ref` and `onContextMenuOpenChange`. Radix still composes the trigger ref and owns the menu. A completed action reports menu closure; rejected actions keep it open. Native Admin lists register mounted row leases and their exact open menu origin. The request captures a resolver into the keyed screen's row registry, not a retained element or the first selected ID. Unmount cleans row/menu leases; duplicate IDs fail closed. Explicit return-focus resolvers and detail origins retain precedence; the existing return-focus lifetime revokes stale requests.

Evidence: `.tmp/native-row-return-focus/`.

- `test-red.log`: initial row regressions failed on baseline. It also retained an unchanged collection-URL 5000ms timeout and four fixture revocation failures: the fixture had not drained the closing native context menu before observing dialog cancellation. The fixture now waits for native menu closure before observing cancellation; no focus assertion or test timeout was weakened.
- `test-rechecked.log`: **544 Admin tests /39 files** pass, including **16 new row cases** (ordinary and recovered origins, reordered multi-selection, missing and duplicate rows, foreign sessions, explicit precedence, StrictMode ref cleanup, query/route/pause/disposal revocation). A fast-refresh fixture initially retained the same DOM node under React batching; a held read now proves actual replacement.
- `base-test.log`: **314 Base tests /38 files**, including three new native ref/cleanup/menu-lifecycle cases, plus **58 build/package tests** pass.
- `browser.log`: **48 serialized native browser journeys** pass across detail, row and multi-selection, success/recovery/revocation/cancellation, light/dark and LTR/RTL. `browser-all.log`: **160 serialized Admin browser journeys** pass on the final source build, including those 48 native cases. Exact write targets, no replay, restored keyboard focus-visible and no document overflow are asserted.
- Base/Admin builds and type checks pass. Initial formatting/type corrections are archived; the final root check passes. Four parent-inspected images (row light/dark LTR and selection light/dark RTL) show the correct Beta origin after reorder, visible focus, and retained selection.

Reviewer `26375ee2-a668-4bee-b023-11308462a1bd` found no issues and returned **OK for bounded source acceptance** after source and supplied-log review, not independent execution or image inspection. Downstream private-build integrity and the four unchanged consumer focus assertions remain pending. No publication/tag, dependency, styling or CI change was made.
