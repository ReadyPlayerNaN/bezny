# @bezny/admin component reference

Each entry lists its public import path. For a standard CRUD admin, start with the [entity quickstart](README.md#quickstart-register-an-entity); the application mounts its default screens and providers for you.

## AdminAccountMenu

Import from `@bezny/admin/header`.

- **Brief summary:** User menu for the signed-in account.
- **Intentions and usage:** Supply user information and supported account actions in the header. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/header.test.tsx#L368).
- **Interaction:** Open the menu and select an account action.
- **Use something else when:** Use [`AdminCommandPalette`](#admincommandpalette) for cross-application commands.

## AdminActionDialog

Import from `@bezny/admin/application`.

- **Brief summary:** Dialog host for requested admin actions.
- **Intentions and usage:** `AdminEntityScreen` already mounts the dialog, even with a custom shell. Mount one yourself only if you replace that screen integration and still handle registered actions. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-entity-routing.tsx#L75).
- **Interaction:** Pending requests can prompt for input or confirmation before running.
- **Use something else when:** Use [`AlertDialog`](https://github.com/ReadyPlayerNaN/bezny/blob/master/packages/base/COMPONENT-REFERENCE.md#alertdialog) for a standalone confirmation unrelated to admin actions.

## AdminApplicationProvider

Import from `@bezny/admin/application`.

- **Brief summary:** Root of a registered entity admin.
- **Intentions and usage:** Render once with the application returned by createAdminApplication. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/acknowledged-updates-browser.tsx#L76).
- **Interaction:** Installs routing and runtime; route changes render the appropriate entity screen.
- **Use something else when:** Use [`AdminProvider`](#adminprovider) only when supplying your own router integration.

## AdminApplicationShell

Import from `@bezny/admin/application`.

- **Brief summary:** Ready-made frame for registered entity routes.
- **Intentions and usage:** Use in a custom application Root; pass title, tools or footer. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/demo/src/editorial-auth-root.tsx#L49).
- **Interaction:** Built-in navigation switches routes and adapts to viewport.
- **Use something else when:** Use [`AdminLayout`](#adminlayout) for a frame with host-supplied slots.

## AdminBuildingBlocksProvider

Import from `@bezny/admin/building-blocks`.

- **Brief summary:** Scoped layout and page overrides.
- **Intentions and usage:** Wrap the custom subtree with building-block replacements. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/building-blocks.test.tsx#L176).
- **Interaction:** Changes component selection, not focus or navigation by itself.
- **Use something else when:** Use [`AdminApplicationShell`](#adminapplicationshell) slots for simple branding.

## AdminCollectionFilters

Import from `@bezny/admin/list`.

- **Brief summary:** Registered collection filters.
- **Intentions and usage:** Mount in a custom collection screen to use registered filter metadata. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L241).
- **Interaction:** Choosing a filter updates the list query.
- **Use something else when:** Use [`Filters`](https://github.com/ReadyPlayerNaN/bezny/blob/master/packages/base/COMPONENT-REFERENCE.md#filters) for application-owned filtering outside registered collections.

## AdminCollectionPagination

Import from `@bezny/admin/list`.

- **Brief summary:** Pager for a registered list.
- **Intentions and usage:** Place below the records in a custom list view. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L345).
- **Interaction:** Page and page-size controls request a new slice of records.
- **Use something else when:** Use [`AdminDefaultListPage`](#admindefaultlistpage) if the entire generated list is appropriate.

## AdminCollectionSorting

Import from `@bezny/admin/list`.

- **Brief summary:** Registered sort controls.
- **Intentions and usage:** Expose the configured sort fields on a collection screen. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L242).
- **Interaction:** Selecting a sort changes the query order.
- **Use something else when:** Use [`AdminCollectionFilters`](#admincollectionfilters) to restrict membership rather than ordering.

## AdminCommandPalette

Import from `@bezny/admin/header`.

- **Brief summary:** Searchable command launcher.
- **Intentions and usage:** Use the application catalog or supply commands explicitly. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/command-editor-browser.tsx#L29).
- **Interaction:** Open, search, navigate results and activate a command.
- **Use something else when:** Use [`AdminEntityNavigation`](#adminentitynavigation) for persistent entity links.

## AdminDefaultDetailPage

Import from `@bezny/admin/application`.

- **Brief summary:** Registered single-record screen.
- **Intentions and usage:** Use under an entity detail route with field metadata. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/native-action-return-focus-browser.tsx#L39).
- **Interaction:** Displays the record and available actions; fields are not inline edits.
- **Use something else when:** Use [`AdminDefaultFormPage`](#admindefaultformpage) for editing.

## AdminDefaultFormPage

Import from `@bezny/admin/application`.

- **Brief summary:** Registered create/edit screen.
- **Intentions and usage:** Provide mutation adapters and field metadata for the active view. Example: `screens: { update: AdminDefaultFormPage }`.
- **Interaction:** Field edits validate and submit through the registered form lifecycle.
- **Use something else when:** Use [`AdminDefaultDetailPage`](#admindefaultdetailpage) for a read-only record.

## AdminDefaultListPage

Import from `@bezny/admin/application`.

- **Brief summary:** Registered collection screen.
- **Intentions and usage:** Use under an entity list route; configure columns and filters in metadata. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/native-action-return-focus-browser.tsx#L41).
- **Interaction:** Browse records and use supported selection, filtering and paging actions.
- **Use something else when:** Use [`Table`](https://github.com/ReadyPlayerNaN/bezny/blob/master/packages/base/COMPONENT-REFERENCE.md#table) for a standalone analytical comparison.

## AdminDefaultLoadingPage

Import from `@bezny/admin/application`.

- **Brief summary:** Initial entity loading state.
- **Intentions and usage:** Use while no ready entity result exists; set collection for a list. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L245).
- **Interaction:** Non-interactive placeholders are replaced when loading completes.
- **Use something else when:** Use [`AdminReloadBoundary`](#adminreloadboundary) to keep already-loaded data visible.

## AdminDefaultUnavailablePage

Import from `@bezny/admin/application`.

- **Brief summary:** Fallback for unavailable entity content.
- **Intentions and usage:** Show when the requested view or record cannot be presented. Example: `NotFound: AdminDefaultUnavailablePage`.
- **Interaction:** When the return-to-collection command is available, activate it to go back to the list. Otherwise the page shows only the unavailable heading.
- **Use something else when:** Use [`AdminDefaultLoadingPage`](#admindefaultloadingpage) for a pending request.

## AdminEntityNavigation

Import from `@bezny/admin/layout`.

- **Brief summary:** Navigation derived from the entity registry.
- **Intentions and usage:** Place in a custom registered admin layout. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/entity-navigation-browser.tsx#L26).
- **Interaction:** Activating a link navigates to the entity collection.
- **Use something else when:** Use [`Breadcrumbs`](https://github.com/ReadyPlayerNaN/bezny/blob/master/packages/base/COMPONENT-REFERENCE.md#breadcrumbs) for a trail within one hierarchy.

## AdminEntityRegistryProvider

Import from `@bezny/admin/context`.

- **Brief summary:** Context for a registry and data session.
- **Intentions and usage:** Wrap entity-aware children with `<AdminEntityRegistryProvider registry={registry} session={session} NotFound={NotFound}>`. Pass the fallback component itself, not a rendered element. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-entity-routing.tsx#L218).
- **Interaction:** Consumers observe data; the provider adds no visible controls.
- **Use something else when:** Use [`AdminApplicationProvider`](#adminapplicationprovider) to assemble the normal application.

## AdminEntityScreen

Import from `@bezny/admin/application`.

- **Brief summary:** Route-driven entity view dispatcher.
- **Intentions and usage:** Let the registered router mount it for entity routes. Example: `component: AdminEntityScreen`.
- **Interaction:** Responds to route and data state by showing the appropriate screen.
- **Use something else when:** Use [`AdminDefaultDetailPage`](#admindefaultdetailpage) when composing just a detail view.

## AdminHeader

Import from `@bezny/admin/header`.

- **Brief summary:** Application-level title and tools.
- **Intentions and usage:** Place in the admin layout header slot. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/acknowledged-updates-browser.tsx#L62).
- **Interaction:** Child tools handle activation; the title is not a page command.
- **Use something else when:** Use [`DefaultAdminPageHeader`](#defaultadminpageheader) for the current page title.

## AdminKeyboardNavigation

Import from `@bezny/admin/keyboard-navigation`.

- **Brief summary:** Optional keyboard target hints.
- **Intentions and usage:** Mount once and expose a setting to disable character shortcuts. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/entity-navigation-browser.tsx#L27).
- **Interaction:** The shortcut displays hints; typing a target code addresses a control.
- **Use something else when:** Use [`AdminCommandPalette`](#admincommandpalette) to search named commands.

## AdminLanguageMenuItems

Import from `@bezny/admin/header`.

- **Brief summary:** Language choices for an existing menu.
- **Intentions and usage:** Place within a dropdown menu with configured admin i18n. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/entity-navigation-browser.tsx#L43).
- **Interaction:** Selecting a language changes the active translation.
- **Use something else when:** Use [`AdminAccountMenu`](#adminaccountmenu) for a complete account menu.

## AdminLayout

Import from `@bezny/admin/layout`.

- **Brief summary:** Configured layout building block.
- **Intentions and usage:** Provide layout slots when composing custom admin chrome. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/acknowledged-updates-browser.tsx#L62).
- **Interaction:** Interaction is delegated to the chosen layout and its children.
- **Use something else when:** Use [`AdminApplicationShell`](#adminapplicationshell) for automatic registered navigation.

## AdminPage

Import from `@bezny/admin/page`.

- **Brief summary:** Configured page building block.
- **Intentions and usage:** Provide heading and content in a custom admin screen. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/action-return-focus-browser.tsx#L36).
- **Interaction:** Delegates to the configured page and its child actions.
- **Use something else when:** Use [`AdminDefaultListPage`](#admindefaultlistpage) for generated collection browsing.

## AdminProvider

Import from `@bezny/admin`.

- **Brief summary:** Lower-level admin router integration.
- **Intentions and usage:** Supply your configured router. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/admin-provider.test.tsx#L83).
- **Interaction:** Provides runtime infrastructure; interaction comes from routed screens.
- **Use something else when:** Use [`AdminApplicationProvider`](#adminapplicationprovider) for a registered CRUD application.

## AdminReloadBoundary

Import from `@bezny/admin/application`.

- **Brief summary:** Refresh presentation around retained records.
- **Intentions and usage:** Wrap entity content inside the registered data session. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L848).
- **Interaction:** Shows refresh activity and offers retry after a failed reload.
- **Use something else when:** Use [`AdminDefaultLoadingPage`](#admindefaultloadingpage) when no content is ready yet.

## AdminRouteBindingsContext

Import from `@bezny/admin/routes`.

- **Brief summary:** Route mapping context for custom integrations.
- **Intentions and usage:** Supply route bindings when overriding built-in route locations. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-entity-routing.tsx#L223).
- **Interaction:** Changes target resolution, not navigation by itself.
- **Use something else when:** Use [`AdminApplicationProvider`](#adminapplicationprovider) for conventional entity routes.

## AdminSelectionBar

Import from `@bezny/admin/list`.

- **Brief summary:** Bulk actions for selected records.
- **Intentions and usage:** Use alongside a registered collection with selection. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/src/admin-default-pages.tsx#L248).
- **Interaction:** Choose a selection command to act on the selected ids.
- **Use something else when:** Use [`AdminCommandPalette`](#admincommandpalette) to find broader application commands.

## AdminToastProvider

Import from `@bezny/admin/toasts`.

- **Brief summary:** Admin notification service and presentation.
- **Intentions and usage:** Wrap consumers of useAdminToasts. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/toasts-browser.tsx#L32).
- **Interaction:** Published messages appear as dismissible notifications.
- **Use something else when:** Use [`AdminActionDialog`](#adminactiondialog) for a pending decision.

## DefaultAdminLayout

Import from `@bezny/admin/building-blocks`.

- **Brief summary:** Stock implementation of the layout building block.
- **Intentions and usage:** Use as a base for a layout override. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/building-blocks.test.tsx#L28).
- **Interaction:** Uses the responsive Shell navigation behavior.
- **Use something else when:** Use [`AdminLayout`](#adminlayout) to respect host overrides.

## DefaultAdminPage

Import from `@bezny/admin/building-blocks`.

- **Brief summary:** Stock page presentation.
- **Intentions and usage:** Use when extending the default page layout. [Usage example](https://github.com/ReadyPlayerNaN/bezny/blob/f11fa760c6a78405ac9b2bcd6d938b05da2a51ab/packages/admin/test/admin-provider.test.tsx#L22).
- **Interaction:** Page structure has no independent activation behavior.
- **Use something else when:** Use [`AdminPage`](#adminpage) when host overrides should apply.

## DefaultAdminPageHeader

Import from `@bezny/admin/building-blocks`.

- **Brief summary:** Stock page title and tools area.
- **Intentions and usage:** Supply heading and headingId when implementing page chrome. Example: `<DefaultAdminPageHeader heading="Orders" headingId="orders-title" />`.
- **Interaction:** Heading is static; supplied tools own their interactions.
- **Use something else when:** Use [`AdminHeader`](#adminheader) for app-wide rather than page-specific chrome.
