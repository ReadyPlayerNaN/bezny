# Choosing browser regression scope

Choose checks by the failure a user could observe. More row counts exercise scale, not new workflows. Theme, direction and viewport variants matter for presentation and focus, but report them as variants of the same workflow.

| Boundary | What to verify | Existing browser fixtures under `packages/` |
| --- | --- | --- |
| Base controls → browser | Keyboard selection, Escape, scrolling, focus restoration | `base/test/accordion.browser.mjs`, `base/test/scroll-lock.browser.mjs` |
| Collection → command | The invoked action targets the intended record or selection | `admin/test/explicit-action-targets.browser.mjs`, `admin/test/record-scoped-actions.browser.mjs` |
| Command → recovery | Focus after dismissal, unavailable records and authoritative data updates | `admin/test/action-read-recovery.browser.mjs`, `admin/test/authoritative-stream.browser.mjs` |
| Form → navigation | Cancel, validation failure and destination focus | `admin/test/form-cancel.browser.mjs`, `admin/test/form-error-focus.browser.mjs` |
| Shell → route | Compact navigation, keyboard focus, active item and RTL layout | `admin/test/entity-navigation.browser.mjs`, `admin/test/capabilities.browser.mjs` |
| Production app → storage | Edits visible in a second tab and after disconnect/reload | `demo/test/editorial-backend.browser.mjs` |

For a broad sweep, build fresh package outputs and run the complete browser suites from their package directories. Use a short writable temporary-directory path for Chromium's Unix sockets. Example for Linux with Chromium installed, from the repository root:

```sh
export TMPDIR="$HOME/.cache/bz-t"
mkdir -p "$TMPDIR"
for package in base admin demo; do pnpm --filter "@bezny/$package" build || exit 1; done
status=0
for package in base admin demo; do
  (cd "packages/$package" && node --test --test-concurrency=1 test/*.browser.mjs) || status=1
done
exit "$status"
```

Keep the original results. Rerun failing files separately to distinguish reproducible failures from intermittent ones. A green retry does not erase the first failure. A browser launch failure does not establish anything about application behavior. Do not change expected values, timeouts or skip lists merely to get a green run.
