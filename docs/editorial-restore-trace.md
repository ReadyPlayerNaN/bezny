# Diagnose initial session restoration

Run `VITE_EDITORIAL_RESTORE_TRACE=1 pnpm --filter @bezny/demo test:browser` to build both the page and worker with timing marks and collect them in Chromium. The test emits only restore phase names, port-local request IDs, process/thread IDs, and monotonic timestamps in microseconds. No session tokens or payloads are included. Tracing is off in ordinary builds.

For the first tab, compare `send` → `receive` → `restored` → `reply`. `restored` is emitted after the worker's session restore operation returns. A client deadline emits `timeout`. An empty trace does not implicate the worker or storage: it means no restore mark was captured. Request IDs restart per client; do not aggregate later tabs by request ID alone.

`spec/restore-settlement.spock` checks single settlement and closure after timeout. It models protocol safety, not a ten-second delivery guarantee or browser startup performance.
