# Managed-action read recovery

## Authorized boundary

Fix the managed-dialog recovery gap reproduced by Joober against 0.3.4. Keep partial outcomes, failed target IDs and RHF drafts mounted when the active read fails. Provide in-dialog read-only retry; never replay successful writes to retry a read. Loading/error snapshots cannot authorize mutation. After recovery, existing membership, selection, availability and stale-route guards remain authoritative. Preserve cancellation, focus, auth pause/disposal and late-completion fences.

Test real registered runtime/router/store/RHF/native controls, repeated failures, partial/full success, background refresh before confirmation, unavailable targets, and cancellation/navigation while recovery is pending. Include serialized browser coverage in light/dark and LTR/RTL. Independently review the final source diff.

No publication, release tags, CI changes, backend changes, new host form owner or private consumer imports. The operator explicitly authorizes local build artifacts for downstream integration; registry adoption is not part of this source slice.

## Status

Implemented without changing the data-session mutation or stale-command protocol. The mounted RHF action retains draft, result and failed IDs during read failure; an internal read-recovery hook calls `session.refresh()` only. Native controls are disabled while records are unavailable. Enabled-commit focus restoration does not override an operator who moved focus to another control. Existing ready-snapshot membership/availability rejection remains unchanged. Cancelling the dialog does not cancel the page-owned read, but late completion cannot revive or focus it; route/auth/disposal still cancel reads through the session.

Sixteen added runtime/router/store/RHF tests pass, including normal selection versus explicit targets, full success without a host message, repeated error, in-flight refresh, missing/disabled/unavailable targets and late completion. Twelve new 390px light/dark × LTR/RTL browser cases exercise keyboard confirmation, retry, focus, retained drafts, partial/full success and Escape cancellation.

Validation in `.tmp/action-read-recovery/`: frozen install, check, build, typecheck, unit matrix (Admin **447**, Base **311 + 58**, Demo **83 per routing configuration**), serialized **156 browser cases**, and **17 packaging tests** pass. Build was **3 / 1 cached**, types **5 / 2 cached**, tests **6 / 3 cached**; Admin tests were fresh, Base results were cached. Browser screenshots remain in `.tmp/action-read-recovery-browser/`. Independent fresh-context reviewer `37b477bb-f700-414a-b5b6-5baf87a10126` returned **Merge verdict: OK**, with no findings. It inspected source/tests and logs but did not independently execute gates; report retained as `.tmp/action-read-recovery/review.md`.

Retained failures include a baseline run before Base was built, twelve genuine red runtime cases after prerequisites were built, initial lint/test-environment issues and their corrected reruns. Downstream red evidence remains in Joober's `.artifacts/bezny-queue-live/`. An initial light screenshot caught the dialog's entrance animation; the image was retained and a native opacity assertion added before capture. The twelve-case targeted rerun passed and light/dark screenshots were visually inspected. No assertion was weakened or timeout inflated. No package was published or tagged; downstream local artifact adoption follows source acceptance and must not be described as registry acceptance.
