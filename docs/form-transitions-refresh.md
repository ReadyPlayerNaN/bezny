# Form transitions, action availability and retained reloads

Operator-authorized framework work. Consumer-neutral implementation on top of the native-form-policies revision (`63981ec`), which supplies the currently consumed public API. Existing master and other worktrees remain untouched. The operator subsequently authorized publication of the corrected `@bezny` packages after successful verification. Release preparation follows the functional corrections; no CI change or new dependency is included.

## Acceptance recorded before implementation

1. Managed confirmation availability follows live target records, selection and the action's enabled atom/predicate. Missing or ineligible targets cannot appear actionable. Execution rechecks authority even if a previously retained handler is invoked. Initialized input drafts survive temporary read unavailability.
2. Native and managed form transitions synchronously reject duplicate/conflicting activation from buttons, keyboard submission and palette commands. The activated control shows its busy state for the complete asynchronous transition (including validation/navigation); other controls are unavailable. Failed transitions release the lock. Neutral fieldset disabling must preserve RHF submitted values. No old-authority completion may update a replacement form.
3. Submit eligibility is independently configurable from whole-form readiness. An unavailable submit stays unavailable through every entrypoint, while fields remain editable and ordinary cancellation remains possible outside transitions.
4. Reload of the same authorized resource preserves the mounted UI, focus and initialized dirty form values. Expose a reloading indication. Initial loads, key changes and authority loss still discard unavailable/unauthorized content. Failed reloads retain readable content with an explicit retryable error; retained data must not authorize stale mutations. Acknowledged writes must never replay during read recovery.
5. Real runtime tests cover both valid and unavailable paths, same-turn duplicate events, asynchronous validation, target changes, success/error/cancel lifetimes, reload/error/retry, authority replacement and draft/focus retention. Browser coverage verifies keyboard behavior and narrow light/dark layouts (and existing RTL support). Keep existing unrelated tests intact; explicitly document tests whose expected behavior changes under the newly requested transition policy.

Functional slices: live confirmation availability; shared form transition/eligibility behavior; retained reload lifecycle and presentation. Validate and commit each usable slice before beginning the next. No completion claim from a partial slice.

## Live confirmation availability

The same scope validator now supplies tracked Jotai reads to an open confirmation and still rechecks live state before execution. Missing records, a disabled action atom, a false availability predicate and changed selection disable confirmation. Recovery retains the original input draft; read-retry focus chooses Cancel when confirmation remains unavailable.

Three new regressions failed on the baseline (23 existing explicit-target cases passed). After correction: 566/566 Admin runtime tests, Admin build/typecheck, scoped Ultracite checks and all 12 explicit-target browser journeys pass. The browser matrix includes light/dark and LTR/RTL at 390×844. Evidence: `.artifacts/action-*` and `.tmp/explicit-action-targets-browser/`.

Existing read-recovery tests intentionally no longer expect unavailable confirmations to be enabled. They assert disabled state and then dispatch a programmatic retained-form submit to preserve the independent execution-fencing regression, including its original no-extra-write assertions. This is a requested availability correction, not removal of execution protection.

## Native transitions and submit-only eligibility

Native Save, Cancel and field derivation share a synchronous, mount-owned transition state. Lock acquisition precedes asynchronous RHF validation; all button/command entrypoints use it. Save/Cancel expose Base loading indicators and `aria-busy`; conflicting commands leave the palette. Neutral fieldsets preserve submitted values. `AdminEntityForm.canSubmit({ values, record })` independently gates Save and is rechecked at execution while fields remain editable.

Four new runtime regressions failed before implementation. After correction: 570/570 Admin runtime tests plus build, typecheck and scoped lint pass. All 24 native-policy browser journeys pass, including create/update × button/palette × light/dark × LTR/RTL pending-save checks and blank-draft eligibility. Navigation failure retains the draft and releases the Cancel lock. Three old late-completion tests now leave through external navigation instead of the intentionally disabled Cancel, retaining their late-write/error/focus assertions.

One unchanged full-test rerun produced ten five-second timeouts plus a draft-contamination failure following a timeout. The subsequent unchanged package-script run passed all 570 tests; the failed log is retained, not waived or replaced by relaxed settings. Evidence: `.artifacts/form-transitions-*` and `.artifacts/native-form-policies-browser/`.

## Managed-action transitions

Managed forms now use the same transition lock before RHF validation and through write completion or read-only retry. The activated submit/retry shows progress; Cancel, fields and Radix dismissal are unavailable until it settles. Submit-only eligibility also works on `operation.input.canSubmit`; neutral fieldsets prevent registered-value loss. Two new regressions failed on the baseline. Duplicate-event tests now additionally require one validation, not merely one write.

External-close/route/pause/disposal tests retain late-validation, abort-ignoring transport and no-late-feedback checks. Cases that previously clicked Cancel during a pending operation now explicitly close the request externally or navigate, because pending user cancellation is intentionally unavailable. Browser scenarios assert Escape cannot dismiss a transition, then verify normal dismissal after recovery or late-result fencing after navigation.

Verification: Admin build/typecheck, scoped formatting/lint, 572/572 Admin runtime tests, and 24/24 explicit-target/read-recovery browser journeys. Logs: `.artifacts/managed-*`. Retained reloads remain to be corrected before publication.

## Native deletion confirmation

The native deletion dialog also uses the shared synchronous transition state, shows progress on Delete, and tracks captured-key/record/selection availability. It closes on scope loss and ignores old completion after external closure. Two new regressions failed before correction: missing-target availability and same-turn duplicate/cancel activation. Admin build/typecheck, scoped lint and all 574 runtime tests pass (`.artifacts/deletion-*`). Existing failure/retry, selection and Radix focus tests remain in place.
