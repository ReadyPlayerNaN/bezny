# Native managed-action return focus

## Authorized boundary

Correct native detail-menu return focus when an authoritative refresh or read-only recovery replaces its Actions trigger. Existing explicit custom-action resolvers do not identify the replacement native trigger. Source-only correction and verified private artifact adoption are authorized; no publication or tags.

The framework owns the native origin. Register the actual trigger, and retain only a screen-local focus reference across loading/error/ready content remounts. Resolve that reference only in the existing Radix close-auto-focus path. Do not guess DOM identities, add focus timers, retain primary records, patch requests after dispatch, or require consumers to replace/configure the native menu. Existing explicit return focus and non-native focused-element behavior remain compatible.

Acceptance: real default-screen/runtime/router/store tests and light/dark LTR/RTL browser journeys cover ordinary Cancel/Escape, successful refresh, failed refresh and repeated read recovery, exactly-once writes, replacement-node identity, missing trigger, route/query/locale changes, pause/reconnect, disposal/provider unmount and independent application instances. Existing focus lease revocation must remain synchronous; returning to the same route/key cannot revive an obsolete origin. Check/build/types/unit/browser/packaging gates and independent final review precede commit and private adoption. Preserve failing evidence; do not weaken assertions, extend timeouts or change suite concurrency to obtain a pass.

Non-goals: stock deletion/navigation redesign, custom collection focus changes, new public configuration, header layout fixes, token/styles changes, unrelated features, dependencies, CI or release manifests.

## Implementation and evidence

The keyed `AdminEntityScreen` now provides a native origin registration lifetime around its replaceable content. `AdminDetailActions` registers its real trigger ref; an internal WeakMap associates only mounted native nodes with their session-bound resolver. The resolver follows the currently registered trigger, not an inferred DOM identity. Detached nodes are removed. Duplicate native menus in a custom page fail closed. Managed request creation captures this resolver only for a matching session; explicit return-focus options and non-native fallback behavior are unchanged. The existing close-auto-focus lease remains the sole restoration path and preserves synchronous revocation.

Evidence in `.tmp/native-action-return-focus/`:

- `red.log`: two desired replacement-focus failures, one test-authoring assumption failure, eight passing controls. The mistaken case assumed a collection page-size query changes a detail request key. Its replacement asserts the actual unchanged key and preserved focus; real key changes remain covered by route/record/locale and the existing collection resolver suite.
- `green-initial.log` retains one other test-authoring assumption: a missing recovered record leaves the native dialog unavailable until Cancel, rather than automatically closing it. The final case cancels the actual dialog and asserts no arbitrary restoration.
- `browser-red.log`: **eight failures / eight passing controls** against the unchanged baseline public build. Successful refresh and failed-read recovery lost native focus in all four theme/direction combinations; ordinary Escape and revoked-origin controls passed.
- `test-final.log`: **528 Admin tests /38 files**, including **16 new native-origin tests**, freshly executed. The root matrix passed **6 tasks /4 cached**; Base's311 unit tests and58 build tests were cached, Demo's83 tests per routing configuration were fresh. Existing explicit-resolver controls remain covered. New cases cover same-key pause/reconnect, absent/ambiguous origins, independent applications and detached/foreign registration rejection.
- `check-session.log`, `build-final.log`, `types-final.log`: pass; build **3 tasks /1 cached**, types **5 /3 cached**. Admin output was moved aside before each source build, preventing stale chunks from surviving `emptyOutDir:false`.
- `browser-final.log`: **204 serialized browser cases pass**. `browser-native-final.log`: the final16 native journeys pass again with a stronger keyboard `:focus-visible` assertion; screenshots disable finite CSS animations for stable inspection. No product focus timer or assertion timeout was added. Parent inspected the four themed/directional native-focus screenshots.
- `packaging-final.log`: **17 packaging tests pass**. No release manifest, tag, publication or dependency change.

Independent reviewer `63ff126d-ec41-4672-b204-342e66fc82f8` found no issues and returned **OK for the upstream source correction**. Its receipt is retained as `review-final.md`. Review covered source and supplied logs, not independently executed checks or screenshot inspection. These are upstream source/build gates, not downstream installed-artifact acceptance.
