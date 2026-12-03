# Managed action return focus after refresh

## Acceptance boundary

Managed actions can refresh a collection that unmounts and recreates its rows. An explicit action's captured `HTMLElement` then becomes detached; Cancel cannot restore focus to the replacement row. Keep the existing element option and add an explicit, synchronous return-focus resolver for custom collections. Resolve it only from Radix's close-auto-focus event, after the host has rendered the current collection. Do not guess replacement DOM identities.

- Preserve existing element/null callers and native Radix dismissal behavior.
- Permit a pure `() => HTMLElement | null` resolver through public `forRecords`.
- Never invoke a stale resolver after route/query/locale changes, auth pause, disposal or provider unmount. Observe synchronous session transitions so a pause/reconnect to the same request key cannot revive an old focus lease.
- A missing/disconnected result must not focus an arbitrary document element.
- Do not change action targets, selection, validation, read recovery, mutation scheduling, forms, automatic submission or command availability.
- Exercise replacement nodes after authoritative refresh, ordinary Cancel and Escape, null/disconnected results, route/auth/disposal and same-key return. Keep real runtime/store/router/RHF tests and light/dark LTR/RTL browsers.
- Run source, build, type, unit, browser and packaging gates and independent review. No release tags or package publication. Local artifacts must identify this new source commit rather than reuse the prior recovery artifact's version/path.

## Source implementation and validation

The boundary above was recorded before implementation. The public command option now accepts the resolver without changing element/null callers. A dialog-lifetime subscription revokes the focus lease on any synchronous session-key transition, including transitions React batches away. It survives a normal Cancel until Radix's close event, but is disposed with its component. No focus timers, guessed DOM replacements, mutation changes or extra record caches were added.

Evidence is retained in `.tmp/action-return-focus/`:

- `red.log`: **five desired-behavior failures / six passing controls** before the source fix. Runtime assertions verify both the detached original node and its connected replacement. The consumer independently has the same real production-router failure; its integration is still pending.
- **14 new runtime tests** cover replacement after a committed write, Cancel, Escape, legacy elements, null/detached resolver results, route/query/locale, pause/disposal/unmount, same-key reconnect and Cancel immediately before an auth transition. The initial page-two test was auto-clamped back to page one by the real runtime; the query-change fixture now uses an admissible page-size change instead. The failed run remains in `green-final.log`.
- Frozen install; full check/build/typecheck/unit matrix passed. Admin **461**, Base **311 + 58 built-output tests**, Demo **83 per routing configuration**. Build **3/1 cached**, typecheck **5/3**, tests **6/4**; Admin gates were fresh.
- **168 serialized native browser cases passed**, including **12 new** narrow light/dark × LTR/RTL success/read-recovery/revoked-lease journeys against built public exports. All four return-focus screenshots were inspected. Focus, exactly-one-write, no overflow and page-error assertions passed.
- **17 packaging tests passed** in `packaging-all.log`. The initial packaging invocation covered only the nine stable-release helper tests; the final run also includes all eight preview-package tests.
- Node **24.14.1**, pnpm **10.34.5**. Formatting/lint diagnostics and the first green run are retained rather than replaced. The subscription was restructured to have one explicit component-lifetime cleanup, without suppressing lint.

Independent reviewer `ce335ede-5883-42c3-bbe2-eb129d3e9a0a` returned **OK with notes**, with no findings. It inspected the complete source diff and retained logs, but did not execute commands or independently validate consumer integration or registry artifacts. The report is retained as `review.md`. No publication, release tag or consumer artifact adoption is claimed by these source gates.
