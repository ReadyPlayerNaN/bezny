# Native managed-action return focus

## Authorized boundary

Correct native detail-menu return focus when an authoritative refresh or read-only
recovery replaces its Actions trigger. Existing explicit custom-action resolvers do
not identify the replacement native trigger. Source-only correction and verified
private artifact adoption are authorized; no publication or tags.

The framework owns the native origin. Register the actual trigger, and retain only
a screen-local focus reference across loading/error/ready content remounts. Resolve
that reference only in the existing Radix close-auto-focus path. Do not guess DOM
identities, add focus timers, retain primary records, patch requests after dispatch,
or require consumers to replace/configure the native menu. Existing explicit return
focus and non-native focused-element behavior remain compatible.

Acceptance: real default-screen/runtime/router/store tests and light/dark LTR/RTL
browser journeys cover ordinary Cancel/Escape, successful refresh, failed refresh
and repeated read recovery, exactly-once writes, replacement-node identity, missing
trigger, route/query/locale changes, pause/reconnect, disposal/provider unmount and
independent application instances. Existing focus lease revocation must remain
synchronous; returning to the same route/key cannot revive an obsolete origin.
Check/build/types/unit/browser/packaging gates and independent final review precede
commit and private adoption. Preserve failing evidence; do not weaken assertions,
extend timeouts or change suite concurrency to obtain a pass.

Non-goals: stock deletion/navigation redesign, custom collection focus changes,
new public configuration, header layout fixes, token/styles changes, unrelated
features, dependencies, CI or release manifests.
