# Native form policies

Scope: close the consumer's proven Cron parity gaps through registered native forms. The governing consumer ADR is `docs/adr/bezny-admin-interface.md` (Cron native form parity prerequisite). Existing default behavior must remain unchanged.

- Optional `AdminEntityForm.afterSave`: `detail` (existing default, list fallback), `list`, or `stay` (update only). Stay uses the native authoritative refresh and fresh form initialization, not an adapter read/navigation bridge.
- Optional `cancelDestination`: `detail` (existing update default) or `list`. Creation always cancels to the list because it has no existing record.
- Optional `ready: Atom<boolean>`: defaults true. False disables native fields, Save and field commands while retaining RHF values and allowing Cancel. All execution paths recheck it live, including after asynchronous validation and derivation. This is separate from entity mutation authorization: revocation still makes the entity unavailable and discards its form as before.

No autosave, draft persistence, replacement form owner, public release, tag, new CI step, dependency, backend or authorization change. Verify default/configured navigation, exact writes, read recovery, failed writes, readiness loss/recovery, Cancel, stale commands, asynchronous validation/derivation, and scope/lifetime fences with runtime tests and serialized browsers. Private adoption is separate from source acceptance. Independent reviewer `d454e81e-8d73-4a6d-baf9-bfce13615947` returned **OK** for the bounded source change, with no issues, from source and supplied-log review (no independent execution or screenshot inspection).

## Validation

Evidence is retained in `.artifacts/native-form-policies/`:

- `test-red.log`: all eight initial desired behaviors fail on the previous native implementation. `test-initial.log` then exposed the stay editor retaining its old draft rather than the canonical response; native completion now rebases values and the edit origin only after its own acknowledged authoritative refresh.
- `test-full.log`: **563 Admin tests / 40 files**, including **19 new policy cases**, and the package build-smoke check pass. Scope covers configured/default Save and Cancel, a second explicit save with a fresh origin, readiness/draft retention, stale commands, asynchronous validation/derivation, write failure, acknowledged read recovery without replay, cancellation during a pending write, entity mutation revocation, and invalid registration policies.
- Base/Admin builds, Admin typecheck and repository `pnpm check` pass. Initial type checks encountered unbuilt self-package entrypoints and a fixture exact-optional-property error; both are retained. Fixture hook/mock/format/lint failures and the erroneous `app.runtime.session` fixture access are also retained.
- `browser-full.log`: **184 serialized Admin browser checks**, including **24 new policy journeys**, pass. Button/palette Save, keyboard Cancel, temporarily disabled fields/Save with retained drafts, and acknowledged read-only recovery run in both themes/directions at390px. The first run's four retry queries matched both header and body buttons; the fixture now selects the inline retry within `main`.
- `packaging.log`: **17 packaging tests** pass. No publication or tag was performed.
- Parent visually inspected four actual screenshots: light/LTR pending, dark/RTL pending, light/RTL saved and dark/LTR saved. Source/log review must not be represented as independent execution or image inspection.

No test timeout, assertion contract or concurrency setting was weakened. Private artifacts, consumer adoption, Cron production parity and registry acceptance remain separate gates.
