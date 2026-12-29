# @bezny/demo

A runnable editorial admin using `@bezny/admin`'s **default application shell and registration-driven CRUD pages**. For a new host app, start with the [entity quickstart](../admin/README.md#quickstart-register-an-entity), not the demo’s mock authentication or SharedWorker.

## Run

```sh
pnpm install
pnpm --filter @bezny/demo dev
```

The dev script builds base/admin first, then starts Vite (normally `http://localhost:5173`). A browser supporting module SharedWorkers is required; unsupported browsers show an explicit startup error instead of silently using a per-tab backend. Data and authentication are simulated in a SharedWorker. Without a valid session, the application starts on the login screen; after signing in, `/` opens the first registered entity, Articles. Pages is a second independent entity with the same UI/data shape. Rebuild the library packages after editing their source; demo edits update through Vite.

Open `/components.html` on the same Vite server for standalone base-component examples. No login or SharedWorker is needed on that page.

## Framework header and tools

`AdminApplicationShell` supplies the header, entity navigation, command palette and route outlet. The demo passes a title and an account-menu wrapper through `tools`, and leaves the footer unset. The account wrapper binds the mock session, persistence callbacks and logout cleanup to the built-in account menu.

Try **Articles → Planning the next release** to follow links to the Releases desk, Maya Chen, and the corrections policy. Their detail pages link back to the draft. Edit the brief to choose another contributor, section, or related page from live records, then save and follow the updated links. Choose **Unassigned** to remove a relationship. The worker prevents deleting records while an article still references them. **Sections → Events desk** is a seeded example with no assignments.

Try **Pages → page 2** for a realistic publishing queue: review the draft newsletter help and event archive, filter for **Draft**, or search for **events**. Switch to Czech and open **Akce a přístupnost** to see translated page content; untranslated records fall back to English.

The workspace also mounts [`AdminKeyboardNavigation`](../admin/README.md#optional-letter-hint-navigation). Press **F**, then type a visible hint code to activate a control or focus an editor. The **Keyboard navigation (F)** checkbox in the account menu toggles this optional character shortcut; it is enabled initially and does not intercept typing or Ctrl/Cmd+K. Open menus/dialogs/navigation popovers scope hints, and the first Escape cancels hints without closing the underlying layer.

## Login and account demo

- **Email/password:** `editor@example.com` / `bezny-demo`. Incorrect credentials show a retryable error; required fields and email format use RHF validation.
- **Social login:** choose the **Google** or **GitHub** logo under **Other sign-in options** to simulate that provider's user. The browser simulation issues a mock token for that identity; no authentication server, network request, OAuth popup, or real provider account is involved.
- The main header's **avatar menu** shows the current name/email, **Edit account**, language radio options, and **Log out**. Edit account updates the display name and email in an RHF form; Save updates avatar initials, and Cancel/Escape discards edits. Profile edits do not change the fixed demo login credentials.
- Deep-link URLs are retained through sign-in. Logout hides the admin screens, clears selection/notices/deletion requests, and returns to an empty login form. Editorial records remain in the shared worker after logout.

The SharedWorker stores the active mock token and session records together in IndexedDB. It validates the token against the stored profile and eight-hour expiry; passwords are never stored. Reloads, new tabs, and SharedWorker restarts restore the latest sign-in on the same origin. Logout durably revokes the session and clears the active token if it is still the latest. Clients using the same token receive profile updates and logout notifications. Expired or revoked sessions return to login. If IndexedDB access is denied, sessions fall back to worker memory and cannot survive a worker restart. A valid token saved by the old `localStorage` implementation is migrated on startup, then the old key is removed.

These are simulated tokens, not real authentication or a security boundary. All authentication runs locally, without HTTP endpoints or server middleware. Do not enter real credentials. Login/account labels support English, Czech, and Arabic/RTL.

## One registration drives routes and commands

`editorialResources` describes Articles and Pages without retaining dataset atoms. `createEditorialEntities` uses typed `defineAdminEntity` configurations to register adapters, references, columns, fields, defaults, and filters with `createAdminApplication`. It supplies no `screens`, `NotFound`, or custom deletion actions: list/detail/create/update/loading/unavailable pages and confirmation UI all come from the package. See [default pages](../admin/DEFAULT-PAGES.md).

The application has no entity-specific route definitions:

| Generic route             | Article instance   | Page instance   |
| ------------------------- | ------------------ | --------------- |
| `/$entity`                | `/articles`        | `/pages`        |
| `/$entity/create`         | `/articles/create` | `/pages/create` |
| `/$entity/$recordId`      | `/articles/1`      | `/pages/1`      |
| `/$entity/$recordId/edit` | `/articles/1/edit` | `/pages/1/edit` |

The default shell builds the **Entities** sidebar from the registry; the demo does not render a navigation tree. Each link uses the entity's localized plural label and typed collection route. The searchable palette derives its navigation commands from the same registry, with no second route or action list. Adding another entity registration makes its collection/create commands available automatically; supported record screens provide View/Edit commands automatically.

Every listed entity record has its title rendered as a TanStack Router detail hyperlink, including Articles and Pages. Shared default rows use compact, wrapping inline metadata rather than browser-indented definition lists. The registrations provide whitespace-normalized summaries limited to 140 Unicode code points for list previews and shared success/neutral status badges; detail pages retain the complete body. No custom card or CRUD page is introduced. Normal clicks/Enter navigate without reloading the in-memory application; native Ctrl/Cmd-click and new-tab link behavior remain available. Shared `EntityRowList` rows show actions only in Radix context menus (right-click, touch hold, or Shift+F10), not duplicated inline buttons. Rows highlight on hover/focus, and selection checkboxes appear on hover/focus or while selected; touch devices keep them visible. Single/unselected row menus and detail pages use the same `forRecord` commands as the palette. Menus opened on a selected row in a multi-selection instead use the same `selectionCommands` as the default bulk controls and palette. The package renders a compact in-flow selection bar above the records with the selected count, an icon-triggered action menu, and a clear-selection icon. Delete selected lives in that menu, not a full-width inline button. The bar is shared admin UI, not demo-owned presentation. Record delete targets that row even with another selection; bulk delete uses valid selected IDs. Cancelling bulk confirmation preserves selection. Both request the same Radix-backed confirmation dialog. Confirmation deletes the requested entity's records and navigates through the shared entity-location API.

## Real screen context and form callbacks

Default collection create buttons sit beside the page heading. Refresh/retry is a labeled icon button in the application header immediately left of the command-palette icon, not an individual page button. Default detail pages group list navigation and available record actions in an Actions dropdown beside the heading; record menu items use concise View, Edit, and Delete labels. The shared deletion dialog preserves selection on cancellation and restores focus to the invoking control or row.

The framework `Shell` provides a persistent left sidebar at `>=64rem` (mirrored in RTL). Below that, a localized `PanelLeft` icon button in the navbar opens navigation. At `40rem`–`<64rem`, the non-modal sidebar slides in below the navbar and pushes the full-width main content sideways beyond the viewport, without shrinking it. The navbar stays usable to toggle it closed; reduced motion disables the transitions. Below `40rem`, that same navigation element fills the viewport. There is only one navigation tree: native HTML popover buttons handle toggling, Escape and outside dismissal without a Dialog, portal or application event handlers. Ordinary entity link activation closes the compact drawer and focuses the new heading. Native link modifiers and opening links in new tabs are preserved. CSS viewport queries, backed by four-layer tokens in base, choose all three variants without JavaScript viewport detection. The fullscreen presentation is navigation, not an ARIA modal dialog. No page content is duplicated. The framework owns the application banner’s sizing and padding. On narrow screens the banner can grow as its title and tools wrap. The avatar trigger reuses `IconButton` styling and tooltip behavior without demo-specific button tokens.

Jotai selection is entity-scoped, so article `1` and page `1` cannot be confused. Leaving the collection or switching entities clears selection, including browser history navigation.

Package-owned create/edit screens derive RHF and Bezny fields from entity registration. They register Save/Cancel with `useAdminPageCommands`, binding actual form callbacks. The palette submits through the same RHF handler as the form, with the same validation and focus behavior. No hardcoded form ID or `requestSubmit()` DOM lookup is needed. Commands disappear when their owning screen leaves.

Open **Command palette** with its header button or **Ctrl/Cmd+K** (also toggles it closed). Type to search; **↑/↓** move between commands with wraparound, **Home/End** jump to the first/last, and **Enter** executes the highlighted command without leaving search. **Escape** closes it and restores focus. Parameterized commands focus their RHF field; Back returns to the focused search. Destructive commands still open confirmation after the palette closes. The shortcut does not open another modal over an existing dialog.

`cmdk` owns search ranking, listbox selection, and command keyboard navigation; Bezny's Radix Dialog owns modal focus, dismissal, portals, and naming. Flat compact rows replace the button grid, and the introductory paragraph is removed. The search stays at a fixed viewport-relative position while results change. The list scrolls within `min(50dvh, 20rem)`, with the four-layer `--bezny-control-admin-chrome-palette-list-max-height` → `--bezny-structural-command-list-max-height` → `--bezny-logical-command-list-max-height` → `--bezny-foundation-size-320` chain. Override the structural alias at `:root` or a theme boundary after loading base CSS, or override the admin chrome control alias directly on the command list.

## Presentation and data boundaries

The demo supplies an optional `Root` only to switch between mock login and the stock `AdminApplicationShell`. It does not replace `Layout`, `Page`, or `PageHeader`. Domain-specific record and status styling consumes demo control aliases backed by structural tokens; light/dark theming and responsive chrome stay with Bezny.

The demo owns only its domain adapter, bounded data, validation/projection callbacks, authentication bindings, translations, and shell branding. CRUD pages, forms, filter/pagination controls, deletion confirmation, routing, registry validation, entity context, selection state, and the command catalog are admin-owned. Repository mutation confirmations use the framework's toast host without custom CRUD pages. See [the entity API](../admin/ENTITIES.md) for reusable contracts.

Mock editorial records are deliberately **in memory and bounded**: the worker seeds three articles and eight pages and retains at most 200 records with bounded field lengths. Jotai does not hold entire datasets: each tab's admin session owns one active page/detail and an entry/byte/TTL-bounded cache, aborts stale requests, and clears data/timers/subscriptions on unmount. Permanent application disposal closes only that client's connection; Vite HMR unmounts and disposes the old application without clearing another tab's data. Collection controls use shared `ValueFilter`/`ChoiceFilter` chips above the list and one integrated pagination navigation below it (numbered TanStack hyperlinks, Previous/Next icons, summary, and records-per-page selector); the palette offers the same filters, previous/next, arbitrary page navigation, and page-size changes. Page, page size, search, and filters are shareable URL search parameters (`page`, `pageSize`, JSON `filters`), synchronized with Jotai after route guards. Numbered-page links preserve the complete query for copying/new tabs; reload and Back/Forward restore it. Palette and ordinary controls use the same URL updates. Filters/page sizes reset pagination and selection consistently; out-of-range pages use replacement history when clamped. There is no production backend, authentication, permissions service, or unsaved-change blocker. This demo proves shared entity infrastructure; it does not pretend to be a production content system.

## Loading states

The demo exercises [the four Bezny loading states](../../docs/loading-states.md) against the simulated backend: route-level skeletons for initial loads, a translucent veil while an explicit action replaces rendered data (header refresh, page navigation), an activity strip when another tab's changes trigger a background reload, and the quiet check dot while the adapter's `check` probe verifies staleness before escalating to that reload.

## Shared simulated backend

- `editorial-backend.worker.ts` creates **one repository and session store per worker**, not per connection. Same-origin tabs using the same worker URL/name share data within the browser's storage partition; different browsers/profiles/origins do not.
- All CRUD, filtering, pagination, localized record reads, credential checks, profile changes, and token validation cross `MessagePort` through a typed request/response protocol. Requests are validated again in the worker. Mutations notify other clients, whose existing admin subscriptions invalidate caches and refresh active records. There is no polling or second UI data store.
- Open two tabs, sign in, and edit a record in one: the other tab updates automatically. Reloading one tab preserves records and sessions while another tab keeps the worker alive. Closing/disposal of one client does not clear the backend for other clients.
- **This is not durable storage.** The browser controls worker lifetime. After the last owner closes, a worker restart, or a changed worker asset URL, data and sessions may reset. A lone-tab reload is not guaranteed to preserve them. To reset deterministically, terminate the worker through browser developer tools, then reload all demo tabs. Worker-source changes during development may also require terminating the old worker/reloading all tabs.
- Requests have correlation IDs, a 10-second timeout, cancellation, and pending-request cleanup. Abort cancels the caller's wait and is best-effort at the worker; it cannot roll back an already-committed mutation. Failed/timed-out mutations are **not automatically retried**. Reload to reconnect after a terminal connection failure.
- Limits: 200 records, 128 stored sessions, 128 connected ports, and 64 concurrent requests per client/port. Expired sessions are pruned on sign-in. Normal page closure sends a disconnect; abrupt browser termination is ultimately handled by the browser's worker lifecycle.
- No HTTP API, database, IndexedDB, real OAuth, production authentication, or authorization is introduced. This same-origin simulation is not a security boundary.

For built `dist/` hosting, serve `index.html` for application deep links and serve the emitted `assets/editorial-backend.worker-*.js` as JavaScript (not the HTML fallback). Use an HTTP(S) origin, not `file://`, and allow same-origin workers in any Content Security Policy. No application server is required.

## Languages and localized content

The UI uses i18next/react-i18next with English, Czech, and Arabic resources. The header uses an icon-only Lucide Command button for the palette and a user avatar button with a localized accessible label. Language selection lives inside the avatar dropdown, using Bezny's Radix-backed radio items to indicate the current locale and preserve keyboard navigation/Escape focus return. Account-menu language controls and palette language commands share execution; Arabic switches the application and Radix primitives to RTL. Entity/action labels, filters, pagination, palette prompts, forms, validation, confirmations, and reactive notices are localized. IDs and routes remain stable across locale changes.

Record content is separate from UI resources. The first article has English/Czech/Arabic content; other seed records demonstrate English fallback. The registered content-language field (also exposed in the palette) edits one locale independently of UI language and preserves other locales. Its `deriveValues` callback projects localized title/body values; the package owns the RHF binding and pending/error behavior. New records retain their source language; missing content falls back to English or that source language through i18next. Title/body editing and publication toggling are actual registered form commands. Content resources are ephemeral per-record instances, not a growing global translation registry.

## Source map

- `src/demo-application.tsx`: creates/mounts the shared admin application; no per-entity routes.
- `src/editorial-entities.ts`: typed adapter, column, filter, and form metadata; no custom pages or command catalog.
- `src/editorial-records.ts`: record/value DTOs, validation, and data-source descriptors.
- `src/editorial-backend.worker.ts`, `src/editorial-backend-server.ts`: SharedWorker entrypoint, validated dispatch, connections, and cross-client events.
- `src/editorial-backend-repository.ts`, `src/editorial-backend-sessions.ts`: worker-owned bounded records and simulated sessions.
- `src/editorial-backend-protocol.ts`: wire contracts and request validation.
- `src/editorial-backend-connection.ts`, `src/editorial-backend-client.ts`: Vite worker construction, RPC, cancellation, and connection cleanup.
- `src/editorial-repository-client.ts`: admin adapters, staleness probes, and realtime subscriptions over RPC.
- `src/editorial-notices.ts`: application-local mutation feedback.
- `src/editorial-content.ts`: localized-content contracts and standard i18next fallback.
- `src/editorial-translations.ts`: UI resource bundles; no record data.
- `@bezny/admin/application`: stock shell, default CRUD, loading/unavailable pages, field commands, and shared delete confirmation.
- `src/editorial-auth-root.tsx`: switches between mock login and the stock shell, adding account tools and forwarding mutation notices to the toast host.
- `src/editorial-authentication.tsx`: login screen callbacks to the authentication service.
- `src/editorial-auth-contract.ts`: session/profile DTOs and fixed demo identity.
- `src/editorial-auth-state.ts`: application-scoped user and restoration state.
- `src/editorial-auth-session.ts`: token-only browser storage and worker-backed authentication bindings.
- `src/editorial-account-menu.tsx`: mock-authentication/account callback bindings for `AdminAccountMenu`.
- `src/editorial-account-translations.ts`: localized login/account messages.
- `@bezny/admin/header`: shared header, palette, account editor and `AdminLanguageMenuItems`.
- `src/editorial-appearance.scss`, `src/editorial-admin.module.scss`: scoped presentation using internal workspace Sass token accessors.

## Checks

```sh
pnpm build
pnpm typecheck
pnpm test
pnpm exec ultracite check packages/admin packages/demo
# Requires Chromium on PATH, or CHROMIUM_PATH=/path/to/chromium:
pnpm --filter @bezny/demo test:browser
```

Admin tests verify arbitrary/renamed entity registrations, generic routing and encoded IDs, route/capability-command parity, permission updates, missing targets, scoped selection, real screen command registration/cleanup, and invalid registrations. Demo tests exercise LCRUD, two independent entities, shared palette/UI actions, forms, history, and modal keyboard/focus behavior. Sass tests verify pure accessors and emitted token references. Worker tests run the real dispatcher over structured-cloning MessageChannels, covering multi-client CRUD, invalidation, sessions, bounds, cancellation, timeout, and disposal. The separate Chromium test runs the production build across real tabs, verifies a single SharedWorker, cross-tab UI updates, reload/disconnect survival, and unsupported-browser feedback.
