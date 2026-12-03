# Authoritative subscription failure

Status: implemented, source gates passed and independently reviewed. The acceptance boundary below was recorded before implementation. Local development only; no publication or release tag is authorized. Base: `8c673ab179362b1f3e125f214b254eab6446590f`.

## Evidence and distinction

The existing subscription contract deliberately keeps ordinary loaded records usable when a notification-only stream fails. `realtime.test.ts` explicitly tests this. That default must remain unchanged for independent HTTP-backed reads.

A consumer whose subscription is also its sole authoritative record source cannot use that default safely. Two real production-router/store/native-action regressions against the private baseline show an idle terminal failure leaving the snapshot `ready`, and a subsequently submitted mounted managed form issuing two writes. Pending-read failure already reaches the ordinary resource-error state; the missing case is terminal failure while no primary read is pending.

## Bounded contract

- Add an optional public `AdminSubscriptionFailureOptions` parameter to `observer.onError(error, options)`, with `dataUnavailable?: boolean`. Omission or false retains existing notification-only semantics. This is an explicit adapter declaration, not framework inference from a transport name or error message.
- A current lease reporting `dataUnavailable: true` revokes its active primary records synchronously, invalidates that entity's cache, aborts obsolete reads, exposes the ordinary data error and prevents stale commands/managed submissions. No second cache, guessed data, synthetic targets or consumer authority workaround.
- The failure is latched for that lease. Scheduled background refresh and post-write refresh cannot automatically reconnect or replace the failure with stale success. An already-started write may complete: preserve its actual result and failed subset without replaying successful writes. Managed RHF draft/result and read-only recovery use the existing action-recovery lifecycle.
- Explicit `session.refresh()` retries the failed subscription and reads fresh authority. Leaving the entity/locale or pausing/disposal retires the lease. Same-entity query changes alone do not silently retry a terminal source failure.
- Late events, rejected reads and cleanup callbacks from retired leases cannot publish primary data into a replacement route, locale, authentication lifetime or disposed session. Synchronous setup failure must not start an unusable primary read.
- Create views have no primary record read to revoke. Do not add new CRUD form lifetime behavior. Opt-in record-dependent views use existing resource-error presentation; default notification subscriptions and edit/create draft policy remain unchanged.
- Host transport, authentication, backend authorization, payloads, aggregate-only activity retention and explicit transport admission remain host responsibilities.

## Validation required

Retain red evidence. Cover idle and initial/in-flight read failure, scheduled work, normal notification-only errors, stale callbacks/reentrant cancellation, explicit retry, committed partial/full managed results and forced stale form submissions. Use real application/router/store/RHF controls. Exercise narrow light/dark × LTR/RTL browser recovery and inspect screenshots. Run source check/build/type/unit/browser and packaging gates, then independent final-diff review. A new commit-derived private artifact and consumer acceptance are separate later gates; never overwrite the prior private artifact or claim registry acceptance.

## Source evidence

Evidence: `.tmp/authoritative-stream-failure/` (retained locally).

- Baseline full Admin run: **11 failures / 466 passes**, including the new authoritative-source cases (`red.log`). The package test script consumed the supplied filenames only after its full Vitest command; this was a full run, not a targeted one.
- A stronger atomicity regression then proved that cleanup and realtime-error subscribers initially still observed ready data: **1 failure / 28 passes** (`atomic-red.log`). The final implementation revokes data before those callbacks, retires unsubscribe handles before invoking them and fences reentrant activation.
- Targeted runtime/managed-action cases: **48 passed** (`green-atomic.log`).
- Frozen installation, `pnpm check`, `pnpm build`, `pnpm typecheck` and `pnpm test --concurrency=1` passed. Full Admin: **477 tests**, including 16 new cases; Base **311 + 58** cached; Demo **83** per routing configuration. Root tasks: build **3/1 cached**, types **5/3**, tests **6/4**; Admin fresh.
- **180 serialized browsers passed**, including 12 new 390px light/dark × LTR/RTL idle/partial/full recovery cases. Targeted new matrix also passed independently. Four `authority-{theme}-{direction}.png` captures were inspected: retained draft and real outcome, disabled write, visible/focused retry, no clipping.
- **17 packaging tests passed**. No publication, tag or private artifact was made from this source yet. The consumer still uses the preceding focus artifact.
- Formatting failures are retained. Assertion grouping preserved the same checks; activation logic was split by validation responsibility to satisfy complexity limits. No suppressions or timeout changes were added to accommodate failures.

These are source gates, not downstream acceptance.

## Independent review

Reviewer `9b29767f-9104-48ef-b436-15a6aa11a294` returned **OK with notes**, no issues, after source/diff/log inspection; it did not execute commands or inspect screenshots. Receipt: `.tmp/authoritative-stream-failure/review-initial.md`. Its residual coverage note identified late read rejection (late success was already tested). The regression now explicitly covers both promise resolution and rejection after authority loss. This follow-up changes tests only, not runtime or browser source. Check, types and full units passed again: **478 Admin tests (17 new)**, root types **5/2 cached**, tests **6/3 cached**; logs `check-final.log`, `types-final.log`, `unit-final.log`. Final revalidation `a9ccdde1-611d-47ab-8aec-d79e8d700202` returned **OK with notes**, no issues; the late-rejection coverage note is closed. Receipt: `.tmp/authoritative-stream-failure/review-final.md`. The reviewer inspected the final diff/files/logs, not independent command execution or screenshots. Consumer/artifact and registry acceptance remain separate gates.
