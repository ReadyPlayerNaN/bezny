# Loading states

Bezny distinguishes four loading states for data-backed regions. Each state has a defined trigger, visual treatment, and accessibility contract so operators can tell **what is happening to the data they are looking at** without reading a single status text. `@bezny/base` owns the presentations; `@bezny/admin` owns the data-layer phases and wires them to the presentations. This document is the binding specification for both.

## The four states and the intensity ladder

Retained-content states form an intensity ladder. A quieter state never uses a stronger treatment than a louder one:

1. **Background data check** (quietest) — a small pulsing brand dot.
2. **Background reload** — the same dot, grown one step and still pulsing.
3. **Explicit user-invoked load** (loudest retained-content state) — a translucent veil with a spinner over the retained content, plus the initiating control's own spinner.
4. **Initial loading** stands outside the ladder: it replaces the content with geometry-matched skeletons, because there is nothing to retain yet.

Both background phases share one persistent dot element, so every transition between settled, checking, and reloading is pure CSS: the dot scales in on entry, grows when a check escalates to a reload, and fades away on exit.

### 1. Initial loading

A component is coming from a zero state while a background process loads data: first activation of a resource, or a resource/query/locale change where no data can be retained.

- **Visual:** geometry-matched skeleton placeholders replace the content (`Skeleton`, `LoadingSkeleton`, `EntityRowListSkeleton`, `TableSkeletonRow`). Placeholders pulse gently; `prefers-reduced-motion: reduce` and forced-colors mode render them static.
- **Semantics:** the region is `aria-busy`; exactly one localized status is announced (`LoadingSkeleton`'s `label`, displayed only with `showLabel`). Placeholder children are `aria-hidden` and inert.

### 2. Background reload

The component has rendered data and a background process is fetching updates. The reload **was not initiated by explicit user action**: realtime change notifications, and the automatic post-mutation refresh performed by the data session.

- **Visual:** `BackgroundActivityIndicator` in its `"reloading"` state — the checking dot grows one step and keeps pulsing in the brand color. The retained content stays readable, unobscured, and interactive: the on-screen data is still the best known truth while newer data travels.
- **Semantics:** region `aria-busy`; one polite (`role="status"`) announcement of the localized reload status. Mutation freshness gates stay closed while the reload runs (`isAdminDataFresh` is false), exactly as before this specification existed.

### 3. Background data check

The component has rendered data and a background process is **checking the staleness** of that data. This is deliberately different from fetching updates: a check verifies currency (a cheap adapter probe) and **may** initiate a background reload when it reports the rendered data as stale. Admin triggers the check from realtime change notifications when the adapter provides `check`; without `check`, notifications escalate directly to a background reload.

- **Visual:** `BackgroundActivityIndicator` in its `"checking"` state — a single small pulsing brand dot in the region's top corner. No veil, no dimming: the check is expected to be brief and may conclude "still fresh".
- **Semantics:** purely decorative (`aria-hidden`), with **no announcement** while checking. A check that settles without reloading has no user-visible consequence; an escalation announces through its background reload. Rendered data remains fresh for mutation gating during the check.

### 4. Explicit user-invoked data load

The component has rendered data and, based on explicit user action, it is loading new data: the refresh command, and URL-driven query navigation (pagination, filters, sorting, search) that retains the previous page.

- **Visual:** `ExplicitLoadIndicator` — a translucent veil (derived from the theme surface) with a centered spinner and visible status covers the retained content, communicating that what is on screen is **being replaced**. The initiating control shows its own built-in spinner (for example the header refresh icon or a paging control). The veil is pointer-transparent; interaction policy stays host-owned (page navigation keeps its rows inert, refresh keeps the region interactive).
- **Semantics:** region `aria-busy`; one polite announcement through the veil's `output`. The veil content is `aria-hidden`.

## Data-layer contract (`@bezny/admin`)

`AdminDataSnapshot` expresses the states:

| Field | Meaning |
| --- | --- |
| `status: "loading"` without `retainedPage` | Initial loading. |
| `status: "loading"` with `retainedPage` | Explicit user-invoked load (previous page retained). |
| `refreshing: true` with `reloadOrigin: "background"` | Background reload. |
| `refreshing: true` with `reloadOrigin: "explicit"` | Explicit user-invoked load (`session.refresh()` from a user control). |
| `checking: true` | Background data check on rendered, still-fresh data. |

`refreshing` retains the documented same-key reload semantics; `reloadOrigin` records who started it (public `session.refresh()` → `"explicit"`, realtime leases and post-mutation refreshes → `"background"`). `checking` never blocks mutation freshness; the escalation to `refreshing` does.

`adminDataActivityPhase(snapshot)` collapses a snapshot into exactly one phase — `"initial"`, `"staleness-check"`, `"background-reload"`, `"explicit-load"` — or `null` when settled. UI code must derive presentations from the phase helper rather than re-deriving boolean combinations.

## Adapter contract for staleness checks

Adapters may add an optional `check` member:

```ts
check?: (request: AdminAdapterRequest) => Promise<boolean>;
```

Resolve `true` when the entity's backend data may differ from what this connection recently delivered (or when in doubt), `false` when the rendered data is current. The session runs the probe only for the active entity/locale lease, in response to change notifications, never for speculative preloads. A rejected probe escalates to a full background reload instead of failing the lease; the reload's own failure path applies. Adapters without `check` keep the direct notification → background reload behavior. Unlike notifications, a probe that reports "fresh" does not invalidate cached pages.

## Component contracts (`@bezny/base`)

All three retained-content indicators are overlays. The **host provides the `position: relative` region**; the indicators position themselves inside it and are `pointer-events: none`. Hosts must not nest an indicator inside interactive content; place it as a direct child of the positioned region.

- `BackgroundActivityIndicator({ state, label? })` — the background phases' shared dot. Render it permanently inside the region and pass `state: "checking" | "reloading" | null`: the element persists across flips so entry, exit, and check→reload escalation animate as CSS transitions (reduced-motion renders hard switches and no pulse). While `state` is `"reloading"`, the localized `label` is announced politely exactly once; a check needs no announcement.
- `ExplicitLoadIndicator({ label, showLabel? = true })` — veil + spinner; one polite `output` status, visible label inside the `aria-hidden` veil when `showLabel`.

Announce exactly one status per region regardless of how many signals are visible. Never combine the check dot with an announcement. Initial-loading skeleton rules are unchanged; see [the component guide](../packages/base/COMPONENTS.md#loading-states).

## Tokens

Loading presentations consume the four token layers in dependency order. Foundational primitives (`color-brand` bases, `duration-spinner`, `duration-pulse`, `duration-interaction`, sizes) feed logical aliases, including the theme-aware translucent veil derived with `color-mix` and rebound for dark mode. Structural tokens give the system loading-purpose values (`loading-check-dot-*`, `loading-reload-dot-*`, `loading-activity-*`, `loading-veil-*`, `loading-status-*`). Components bind `--bezny-control-background-activity-*` and `--bezny-control-explicit-load-*` in their own scopes. The skeleton's existing `--bezny-control-skeleton-*` aliases are unchanged. All animation respects `prefers-reduced-motion: reduce` and forced-colors mode.
