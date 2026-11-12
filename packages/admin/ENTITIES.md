# Registered entity applications

One entity configuration drives screens, generic URLs, route context, and commands. Entity definitions describe a resource; **they do not own permanent collection data atoms**.

## Default pages

Entity registrations can derive all CRUD pages from adapter capabilities, field metadata, filters, and actions. `screens` is optional and overrides individual views. See [registration-driven default pages](DEFAULT-PAGES.md) for a no-custom-screens example, field configuration, and default deletion behavior.

## Minimal entity application

In a React 19 browser application in this workspace, add `@bezny/admin` and `@bezny/base` with `workspace:*`, and declare `@tanstack/react-router`, `react`, and `react-dom` as direct dependencies. Run `pnpm install` and build both libraries before starting the host:

```sh
pnpm --filter @bezny/base build
pnpm --filter @bezny/admin build
```

Use this as the application's `src/main.tsx`, with `<div id="root"></div>` in its HTML entry. It is a self-contained, read-only Documents application: `/` redirects to `/documents`, and record links open `/documents/1` or `/documents/2`. The header supplies the command palette and refresh/retry controls; both stylesheets are required.

```tsx
import { defineAdminEntity } from "@bezny/admin/adapters";
import type { AdminDataAdapter } from "@bezny/admin/adapters";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "@bezny/admin/application";
import { AdminHeader } from "@bezny/admin/header";
import { AdminLayout } from "@bezny/admin/layout";
import { Outlet } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";
import "@bezny/admin/style.css";

interface DocumentRecord {
  id: string;
  title: string;
}
const records: readonly DocumentRecord[] = [
  { id: "1", title: "Getting started" },
  { id: "2", title: "Editorial guidelines" },
];
const documentAdapter: AdminDataAdapter<DocumentRecord, never> = {
  list: async ({ page, pageSize }, { signal }) => {
    signal.throwIfAborted();
    const start = (page - 1) * pageSize;
    return {
      items: records.slice(start, start + pageSize),
      total: records.length,
    };
  },
  get: async (id, { signal }) => {
    signal.throwIfAborted();
    return records.find((record) => record.id === id) ?? null;
  },
};
const documents = defineAdminEntity({
  key: "documents",
  label: "Documents",
  singularLabel: "Document",
  adapter: documentAdapter,
  reference: (record) => ({ id: record.id, label: record.title }),
  // Required by the registration contract; unused without mutation operations.
  parseValues: (): never => {
    throw new Error("Documents are read-only.");
  },
});
const Root = () => (
  <AdminLayout header={<AdminHeader title="Documents workspace" />}>
    <Outlet />
  </AdminLayout>
);
const application = createAdminApplication({
  entities: [documents],
  Root,
  cache: {
    maxEntries: 8,
    maxBytes: 2_000_000,
    ttlMs: 30_000,
    maxPageSize: 100,
  },
});
const container = document.getElementById("root");
if (!container) {
  throw new Error("Missing application root element.");
}
const root = createRoot(container);
root.render(<AdminApplicationProvider application={application} />);

// Call when permanently abandoning this application, including host HMR cleanup.
export const dispose = () => {
  root.unmount();
  application.dispose();
};
```

The fixed fixture needs no backend and has no registered filters or localized record content. Production adapters should use bounded backend requests, honor filters/locale, and enforce authorization. To add editing, provide mutation operations, a validating `parseValues`, and [form metadata](DEFAULT-PAGES.md). Default pages and unavailable/loading states need no custom screen components. For a full editable, localized example, see the [demo](../demo/README.md).

## Typed adapters and entity definitions

An adapter implements `AdminDataAdapter<TRecord, TValues>`:

- `list(query, { signal })` returns `{ items, total }`. Respect `query.page`, `pageSize`, `filters`, and `locale`; return only the requested page.
- `get(id, { signal })` returns that record or `null`.
- Optional `create(values, request)`, `update(id, values, request)`, and `remove(ids, request)` perform backend mutations. Update uses `AdminMutationRequest` (exported from `@bezny/admin/adapters`), adding optional opaque `initialRecord` to the ordinary signal/locale request. Default forms capture their starting detached detail once and forward it for application-owned concurrency checks; programmatic `session.update(key, id, values, initialRecord?)` can supply the same origin. Omitted origins preserve the legacy request shape. Validate it in the adapter; it never substitutes for current backend authorization.
- Optional `subscribe(observer, request)` attaches an entity-wide realtime change stream. See the subscription contract below.
- Update may return `undefined` after the backend acknowledges the write instead of returning a record. For an acknowledgement-only endpoint, use `update: async (id, values, request): Promise<undefined> => { await backend.update(id, values, request); }`. Validate backend success according to its contract. Do not fetch a second detail inside the mutation or fabricate a record from submitted/cached values: the session owns invalidation and authoritative reads. `session.update()` returns the actual envelope or `undefined`; callers consuming the result must handle both. Create still requires an actual record and identity.
- Optional `dispose()` releases adapter-owned resources when the application is permanently disposed. It must be safe if multiple definitions share a backend.

Honor cancellation signals and validate backend responses in your adapter. `defineAdminEntity` preserves record/value generics, validates references and list bounds, wraps complete records in `{ id, label, data }` envelopes, and parses unknown form values before passing typed values to mutations. The application independently limits cached payload size. Payloads must be plain JSON-compatible data, not class instances, DOM nodes, cycles, or subscriptions. The cache validates graph depth/node count, creates detached canonical copies, and freezes them so accidental backend/client mutation cannot bypass its bounds.

List and detail screens default to the package-owned pages. Default create/update screens require registered `form` metadata and corresponding adapter operations; custom create/update screens require their operations but may own their forms. `screens` optionally overrides each view. Missing adapter capabilities mean omitted operation commands, not pretend operations. Entity keys are unique lowercase slugs; record IDs are non-empty, unique within each returned page, and cannot be `create` (case-insensitively reserved for the create route). Get adapters and record-returning update adapters must return the requested ID. Invalid async data becomes a recoverable loading error rather than retained invalid state.

Optional `isMutationAvailable(scope)` is the generic stock create/update presentation hook. Its `AdminMutationScope` (exported from `@bezny/admin/adapters`) contains `view: "create" | "update"` and an optional detached `record` envelope. Consume validated backend capabilities; do not evaluate roles in the library or treat visible controls as authorization. Omission preserves existing consumers. The same hint gates stock commands/palette, direct mutation routes and default RHF invocation guards. See [backend-provided mutation presentation](DEFAULT-PAGES.md#backend-provided-mutation-presentation) for current-data, host invalidation and custom-handler responsibilities.

## Optional backend realtime subscriptions

`AdminDataAdapter` optionally implements `subscribe: AdminEntitySubscription`; both this type and `AdminSubscriptionObserver` are exported from `@bezny/admin/adapters`.

```ts
const articleAdapter: AdminDataAdapter<Article, ArticleValues> = {
  ...articleOperations, // Existing typed list/get/create/update/remove methods.
  subscribe({ onChange, onError }, { signal, locale }) {
    // Illustrative backend SDK: the host implements this transport bridge.
    return backend.watchArticles({ signal, locale, onChange, onError });
  },
};
```

The signature is `subscribe(observer, request): () => void`. The observer has `onChange(): void` and `onError(error: unknown, options?: AdminSubscriptionFailureOptions): void`; the request supplies a lifetime `AbortSignal` and current UI locale. Return a synchronous, idempotent unsubscribe function. Honor both signal cancellation and unsubscribe. Connection establishment may be asynchronous internally, but the disposer must be returned immediately and must also close a connection that finishes opening after cancellation.

No realtime transport or backend SDK is bundled. SSE, WebSocket, GraphQL subscriptions, and database change feeds can all implement the same hook. The adapter remains bound to its original `this` through `defineAdminEntity`.

### Session ownership and behavior

- A session owns at most **one subscription**, for the active registered entity and locale. It starts only on admitted activation, never from speculative route preloading or entity registration. Page/filter/view changes within that entity reuse the stream. Entity/locale changes, leaving entity routes, provider unmount/pause, and disposal abort/unsubscribe it; remount creates a fresh lease. Late callbacks from old leases are ignored.
- `onChange()` means **invalidate this entity**, not apply an arbitrary record patch. All its cached pages/details are invalidated. Active lists/details refetch through the normal typed, validated, byte-bounded adapter pipeline, preserving displayed ready data while the background read runs. This keeps filtered ordering, totals, pagination clamping, and missing-record behavior authoritative on the backend.
- Bursts in one event-loop turn coalesce. While a read is pending, changes queue one follow-up instead of repeatedly aborting/restarting it. A response invalidated during its read cannot overwrite newer state or repopulate the cache. No backend event payload/history is retained.
- Newly attached streams invalidate old entity cache entries before reading, covering changes missed while that entity was inactive. The backend must emit `onChange` after an internal reconnect/resynchronization too.
- Displayed create/update forms are **not automatically refetched**, so realtime events cannot discard drafts. Their cached data is still invalidated; initial edit loading catches up before displaying the form. Explicit refresh/navigation uses fresh data. Conflict detection and optimistic concurrency remain backend/domain responsibilities.

Adapters without `subscribe` retain ordinary request/response behavior. To suppress supported streams globally, pass `realtime: false` to either `createAdminApplication` or `createAdminRuntime`. Direct sessions accept it as a fourth argument: `createAdminDataSession(registry, store, cache, { realtime: false })`.

### Failure and reconnect contract

`onError` reports a **terminal** subscription failure. The session aborts/unsubscribes that stream, keeps ordinary loaded data usable, and does not run an automatic retry loop. `session.refresh()` retries a failed lease and reloads the current data. Adapters may instead own reconnect/backoff internally and report `onChange` after catching up; do not report terminal `onError` if the same lease will continue emitting.

If the stream is also the authoritative source for primary records, report `onError(error, { dataUnavailable: true })`. This opt-in synchronously removes active primary records, invalidates their cache, aborts obsolete reads and exposes the ordinary resource-error state before transport cleanup or realtime error observers run. It fences stale managed commands without creating a second cache. The failed lease blocks automatic/background and post-write reads until explicit `session.refresh()` retries it; same-entity query changes do not silently reconnect. Already-dispatched writes may still commit: their actual result and failed subset remain available in the managed dialog, and read recovery never replays them. Leaving the entity/locale, pause and disposal retire that lease. Create views have no primary record read to revoke. Omission or `dataUnavailable: false` preserves the notification-only behavior above; do not opt in for an independent change feed whose failure does not make ordinary reads unavailable.

Read `session.realtimeAtom` using Jotai for `{ entity, status: "inactive" | "active" | "error", error }`. This is separate from the data snapshot's loading/error status; `active` means an attached subscription lease, **not** transport-level connection readiness. Setup and unsubscribe errors are contained and exposed through this channel rather than breaking ordinary reads/disposal. `session.diagnostics()` additionally reports `realtimeSubscriptions` and `realtimeRefreshScheduled`.

## Route contract

| Operation | TanStack pattern          | Example instances                   |
| --------- | ------------------------- | ----------------------------------- |
| List      | `/$entity`                | `/articles`, `/pages`               |
| Create    | `/$entity/create`         | `/articles/create`, `/pages/create` |
| Detail    | `/$entity/$recordId`      | `/articles/1`, `/pages/1`           |
| Update    | `/$entity/$recordId/edit` | `/articles/1/edit`, `/pages/1/edit` |

The detail URL is conventionally `/:entity/:id`. Context reads actual matches and decoded parameters, never pathname regexes/string splitting. Navigation uses typed domain locations and TanStack encoding. Unsupported entities, records, and operations render `NotFound` within the application shell. `/` redirects to the first collection.

Create an application once, outside render. Supply `history` for custom routing/testing, `store` for explicit Jotai ownership, and `cache` to configure data bounds. `AdminApplicationProvider` accepts existing presentation `components` overrides. The low-level `AdminProvider` remains available for unrelated application-owned routing.

## File-based route integration

The application can create its own TanStack file-route tree and use all the same entity features without copying Bezny internals. Use the public runtime factory, then attach that runtime to exactly one host router **before** loading or mounting it:

```tsx
import { AdminApplicationProvider } from "@bezny/admin/application";
import { createAdminRuntime } from "@bezny/admin/runtime";
import { createRouter } from "@tanstack/react-router";

import { routeTree } from "./routeTree.gen";

const admin = createAdminRuntime({
  entities,
  NotFound,
  store, // optional explicit Jotai store, also used by route loaders
  routes: {
    list: { id: "/_admin/$entity", path: "/$entity" },
    create: { id: "/_admin/$entity_/create", path: "/$entity/create" },
    detail: { id: "/_admin/$entity_/$recordId", path: "/$entity/$recordId" },
    update: {
      id: "/_admin/$entity_/$recordId_/edit",
      path: "/$entity/$recordId/edit",
    },
  },
});
const router = createRouter({ routeTree, context: { admin } });
const application = admin.attach(router);
// Render <AdminApplicationProvider application={application} />.
```

Type the root's router context with `AdminRuntime` and put your normal layout and `Outlet` there. Each entity file route renders `AdminEntityScreen` and activates its view through the corresponding loader:

```tsx
import { AdminEntityScreen } from "@bezny/admin/application";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_admin/$entity_/$recordId")({
  component: AdminEntityScreen,
  loader: (args) => args.context.admin.loader("detail")(args),
});
```

Use `list`, `create` and `update` loaders on the other three routes. The host owns `/` redirects, login/error/unknown routes and authentication `beforeLoad` guards. Do not activate data from component effects. Pass the complete loader arguments (including `location`, `preload` and `abortController`). Preloading never changes visible entity state; actual navigation waits for activation after route guards.

Bindings distinguish TanStack route **IDs** (which include pathless layouts and non-nesting markers) from navigation **paths**. Match IDs and paths against the generated tree; `attach` rejects mismatches. Paths must use `$entity` and, for record views, `$recordId`, as in the existing generic route contract. No pathname parsing or second command catalog is needed. The test fixture under `test/file-routes/` is generated by the real TanStack CLI and demonstrates this integration with a pathless layout and non-nested entity routes.

The runtime disables TanStack loader-result freshness on the four bound routes (`staleTime: 0`, `preloadStaleTime: 0`, `shouldReload: true`) and adds `beznyCollectionQuery` search dependencies to the list route while preserving host `loaderDeps` fields. Bezny's bounded session is the only entity-data cache; a cached speculative loader result must not skip activation on navigation. Do not override those options after attach. Other host routes are unaffected. Use one runtime per router/store ownership boundary; a runtime cannot be attached to a different router or reused after disposal.

Admitted list loaders decode URL search into entity-keyed Jotai query state before activating a request. Query controls and palette commands navigate through the same URL contract; browser Back/Forward and fresh deep links reconstruct it. Language changes reactivate through i18next, without changing the listing URL. Response-driven page clamping replaces the out-of-range URL rather than adding a history entry. The provider keeps presentation overrides and language/direction behavior. Unmount pauses the session, clears data/selection/query/commands and removes subscriptions; remount invalidates host routes so loaders reconstruct state. Dispose after unmount when abandoning the application. Backend authorization remains required on every operation regardless of router guards or visible command permissions.

## Data ownership and lifecycle

### Retained data and read freshness

For a same-key reload, `snapshotAtom` retains existing `items`, `references`, `total` and renderable `status: "ready"`, with `refreshing: true`. Ordinary read failure keeps these last-known values and sets `error`; this is **not** fresh mutation authority. `isAdminDataFresh(snapshot)` from `@bezny/admin/data` requires ready data, no active reload and no read error. `adminDataReadStatus(snapshot)` returns the effective loading/error/ready state for recovery controls. Custom mutation controls must use freshness rather than `status === "ready"` alone. Initial loads, resource/query/locale changes, pause and disposal retain their clearing/cancellation semantics. A successful empty/missing response replaces old content normally.

Adapters must explicitly identify authority loss: throw `AdminDataUnavailableError` from `@bezny/admin/adapters` when the loaded data must no longer be presented (for example a permission-denied response). The framework discards retained content instead of treating this as an ordinary retryable transport interruption. Hosts must still pause the runtime immediately on logout or principal/client replacement; this error does not replace that boundary or backend authorization. Authoritative subscription failures retain their existing `dataUnavailable: true` contract. Neither error path caches retained stale values as a successful read.

`useAdminDataSession()` exposes `create`, `update`, `remove`, `refresh`, and `invalidate`, plus the active `snapshotAtom` and diagnostic counters. Backend changes invalidate the entity's cached pages/details and refresh the active request. Default screens derive RHF forms from registration metadata; custom screens can own RHF forms and schemas. Neither duplicates mutation/cache logic. Parse `context.data.items[n].data` with your domain schema when reading complete record payloads.

Jotai holds a single active page/detail snapshot and small UI state (selection, commands, queries). Runtime reference atoms hold only the active bounded page's `{ id, label }` values; they start empty and are explicitly cleared. The cache is application-owned, bounded by entry count **and serialized bytes**, and expires inactive entries automatically. One active page may remain visible after its cache entry expires; its own payload also respects the byte budget. Thus retained data is bounded by the cache budget plus one active snapshot, not the number of previously visited records.

The runtime:

- Cancels superseded reads and ignores late responses, even if an adapter neglects cancellation.
- Rejects oversized pages/payloads instead of retaining them.
- Clears active data, cache entries, timers, query state, selection, page callbacks, and router subscriptions when the provider unmounts.
- Allows remounting the same application with an empty cache and fresh reads.
- Permanently releases resources through idempotent `application.dispose()`, including adapter `dispose()` hooks. Dispose after unmounting when abandoning an application; disposed applications are not reusable.

Adapters own domain persistence separately. Do not close over unbounded client-side collections in production adapters; use a remote/persistent backend. The demo uses a capped application-owned mock repository (200 records, bounded field lengths), clears it on disposal, and disposes its application during Vite hot-module replacement. The immutable seed data is a small constant fixture, not cached runtime state.

## Shared commands and actions

`useAdminEntityCommands()` supplies:

- `navigationCommands` for all registered collection/create routes.
- Current entity `list`, nullable `create`, and nullable `refresh`/retry.
- `forRecord(id)` for supported View/Edit and registered record actions.
- `forSelection(id)` for a checkbox/palette selection toggle.
- `selectionCommands` for bulk actions and clear-selection.
- Registered `pageCommands` and a composed `paletteCommands` catalog.

Commands carry stable identity, labels, one execution function, and optional typed `location`. An optional command `menuLabel` supplies a concise contextual label (for example, `Edit`), while `label` retains the full palette label (for example, `Edit Editorial guidelines`). Default row, detail, and selection menus use `menuLabel ?? label`; the palette uses `label`. Use the same instances/execution paths for navigation, rows, details, menus, and palette presentation. `useAdminEntityNavigate()` accepts `{ entity, view, recordId? }` instead of handwritten URLs.

An entity action has an `id`, `target` (`record`/`selection`), label function, execution callback, optional destructive flag, reactive `enabled` boolean atom, and optional context-dependent `isAvailable(scope)`. An action may also provide `menuLabel(scope)`; its result becomes the command's contextual menu label, falling back to the ordinary label when omitted. The scope includes entity, matched view, target IDs/references, Jotai store, data session, and domain navigation. Use the session for mutations/cache invalidation; request confirmation before destructive changes. Actual backend authorization remains mandatory.

Targets/permissions are revalidated at execution. Bulk commands also revalidate their selection snapshot; stale selection commands cannot mutate a different entity. IDs in different entity namespaces never collide. Selection is limited to current visible references and clears when changing collections, queries, or leaving a list (including browser history).

`useAdminPageCommands(memoizedCommands)` registers real screen callbacks, such as RHF `handleSubmit(save)` and Cancel. These leave the palette when the screen leaves; superseded callback registrations become inert even on the same screen. Compose one registration per active screen rather than competing registrations from independent panels.

## Collection filters and pagination

Configure `filters: [{ key: "search", label: "Search" }, { key: "status", label: "Status", options: [{ value: "draft", label: "Draft" }] }]` and `pageSize` on the entity. Filter keys/options must be unique; an empty option is reserved for clearing. The adapter receives normalized string filters, a one-based page, and a bounded page size, and returns the filtered total (not merely the page length).

`useAdminListControls()` from `@bezny/admin/list` exposes `filterCommands`, `paginationCommands`, optional `clear`, `query`, `total`, and `pageCount`. These parameterized commands are automatically included in `useAdminEntityCommands().paletteCommands`. A command's optional `input` describes its current value, label, constraints/options, and validated `execute(value)` callback. Render the same callbacks in ordinary filters and a palette input editor; do not maintain separate query logic.

Changing a filter, clearing filters, or changing page size resets to page 1 and clears selection. Previous/Next are offered only within known bounds; Go to page validates integers/range. Empty collections have one empty page. Removing the last record on a later page clamps to the new last page. Stale query commands cannot overwrite a newer request. The URL owns the listing query, with small entity-keyed Jotai state synchronized by admitted loaders. A bare collection URL means its registered defaults, not a hidden remembered query. List commands returning from detail/form screens encode that entity's remembered query back into the URL; unmount clears the in-memory projection, and remount reconstructs it from the URL. List screens render distinct loading, error/retry, and empty states; the host owns pending timing for URL navigation.

### Shareable listing URLs

Collection search parameters are `page` (one-based), `pageSize`, and a JSON `filters` object serialized by TanStack Router. Search is a registered text filter, not separate hidden state; for example `/articles?page=2&pageSize=10&filters=%7B%22search%22%3A%22planning%22%2C%22status%22%3A%22draft%22%7D`. Default page/page size and empty filters are omitted when writing URLs. UI locale is not written as a listing parameter. Unrelated host search keys are preserved on query updates.

Only registered filter keys/string values are accepted, with trimmed non-empty values, a 200-character limit and validated enum options. Invalid page/page-size input falls back to defaults; page size must respect the runtime policy. Invalid/unknown filters are ignored before adapter calls. Numbered pagination uses TanStack hyperlinks preserving all current filters/page size, supporting normal link modifiers, copying, and new tabs. Previous/Next icon controls and palette commands update the same URL with normal history entries. Clear/filter/page-size changes reset the page; server-total clamping uses replacement history.

`adminListSearch` and `readAdminListSearch` are exported from `@bezny/admin/list` for custom compositions. The runtime wires the same contract in both routing modes; host search validators/middlewares must preserve these three reserved keys and must not replace the runtime's installed list loader dependencies after attachment.

## Localization and content

The application uses **i18next + react-i18next**, not a separate translation API. It owns an isolated instance by default; pass an initialized `i18n` instance to `createAdminApplication` to integrate existing resources/backends. `createAdminI18n(options)` from `@bezny/admin/i18n` initializes inline resources synchronously, merges the `beznyAdmin` English/Czech/Arabic defaults without overwriting caller translations, and uses English fallback. For asynchronous backends initialize an instance with i18next yourself and await initialization before creating the application.

Entity `labelKey`/`singularLabelKey`, filter `labelKey`, and option `labelKey` use normal i18next keys (including namespace prefixes such as `editorial:entities.articles.plural`). Existing literal labels are default values. Localized registry metadata preserves the same adapters and reference atoms; it never registers duplicate routes/entities. Translate custom action labels with your i18next instance; action scopes expose localized entity labels. Screens use the standard `useTranslation` hook for forms, validation, confirmations, and presentation.

The shared catalog exposes `languageCommands` and includes them in the palette. Commands use `supportedLngs` (excluding i18next's testing mode). UI language changes update adapter `query.locale`; list/get also receive `request.locale`. Locale participates in the bounded cache key, so content from one locale is not mistaken for another. The application boundary supplies `lang`/`dir` and Radix `DirectionProvider`; custom portalled content should also specify its own direction when it does not inherit a primitive's direction context.

**UI resources are not record storage.** Adapters own localized content and return projections appropriate to the requested locale. Forms submit an explicit content locale independently of the UI locale; the backend must preserve other locales. The demo stores at most three bounded content translations per record, uses ephemeral per-record i18next instances for library fallback, preserves literal user interpolation syntax, and never inserts record content into the long-lived UI resource store. Missing content falls back to English or the record's source language. Locale-aware counts use `Intl.NumberFormat` (Arabic numbering for Arabic); persisted IDs remain unchanged.

The demo's RHF Save/Cancel, title/body editing, publication toggle, and content-language switch are all registered screen commands. Optional command inputs support text, numbers, multiline text, and choices; input callbacks have the same registration ownership guards as ordinary callbacks. Keep namespace/resource loading and instance disposal under application ownership rather than introducing module-level record translation caches.

## Demo and verification

[`@bezny/demo`](../demo/README.md) registers Articles and Pages through this public API. Their adapter-backed LCRUD, shared `EntityRowList` context menus, and actual form callbacks demonstrate the same routing/command infrastructure without a second route or palette implementation.

Tests verify adapter validation, bounded navigation/cache growth, byte limits, LRU/TTL eviction, cancellation/late responses, mutation invalidation, repeated mount/unmount, idempotent disposal, generic/encoded routing, permissions, scoped selection, callback ownership, and demo workflows. The demo also renders shared text/choice filters, pagination hyperlinks/icon controls, and parameterized palette commands for arbitrary filters, page numbers, and page sizes. English/Czech/Arabic UI and content, independent localized-content editing, library fallback, locale switching from ordinary controls/palette, reactive notices, localized RHF errors/focus, and RTL keyboard/menu behavior are demonstrated and tested.
