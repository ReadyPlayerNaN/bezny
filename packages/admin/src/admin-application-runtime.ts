import type { AnyRouter } from "@tanstack/react-router";
import type { i18n } from "i18next";
import { createStore } from "jotai";
import type { FunctionComponent } from "react";

import type { AdminEntityDefinition } from "./admin-data-adapter.js";
import {
  adminDataRequestKey,
  createAdminDataSession,
  defaultAdminListQuery,
  isAdminDataFresh,
} from "./admin-data-session.js";
import type { AdminCachePolicy } from "./admin-data-session.js";
import { AdminDefaultUnavailablePage } from "./admin-default-pages.js";
import { registerAdminDefaultTranslations } from "./admin-default-translations.js";
import {
  adminPageCommandsAtom,
  createAdminEntityRegistry,
} from "./admin-entity-model.js";
import type {
  AdminEntityLocation,
  AdminEntityView,
  AdminStore,
} from "./admin-entity-model.js";
import { createAdminI18n } from "./admin-i18n.js";
import { adminListSearch, readAdminListSearch } from "./admin-list-search.js";
import { adminListQueriesAtom } from "./admin-list-state.js";
import {
  adminSearchContextAtom,
  validateAdminSearchSources,
} from "./admin-remote-search.js";
import type { AdminSearchSource } from "./admin-remote-search.js";
import {
  adminRouteLocation,
  adminRouteTarget,
  defaultAdminRouteBindings,
} from "./admin-route-bindings.js";
import type { AdminRouteBindings } from "./admin-route-bindings.js";

export type {
  AdminSearchSource,
  AdminSearchResult,
} from "./admin-remote-search.js";

export interface AdminRuntimeOptions {
  entities: readonly AdminEntityDefinition[];
  NotFound?: FunctionComponent;
  cache?: Partial<AdminCachePolicy>;
  realtime?: boolean;
  store?: AdminStore;
  i18n?: i18n;
  routes?: AdminRouteBindings;
  searchSources?: readonly AdminSearchSource[];
}

/** One data/command authority, independent of how the host creates its routes. */
export const createAdminRuntime = ({
  entities,
  NotFound = AdminDefaultUnavailablePage,
  cache,
  realtime = true,
  store = createStore(),
  i18n: translations = createAdminI18n(),
  routes = defaultAdminRouteBindings,
  searchSources = [],
}: AdminRuntimeOptions) => {
  const registry = createAdminEntityRegistry(entities);
  const sources = validateAdminSearchSources(searchSources);
  if (
    sources.some(
      (source) =>
        source.entityKey !== undefined && !registry.get(source.entityKey)
    )
  ) {
    throw new Error(
      "An entity-scoped search source requires a registered entity."
    );
  }
  let searchController: AbortController | null = null;
  const searchGrants = new Map<string, AbortController>();
  const syncSearchSources = () => {
    if (!searchController) {
      return;
    }
    const discoverable = new Set(store.get(registry.discoverableKeysAtom));
    const activeSources = sources.filter(
      (source) =>
        source.entityKey === undefined || discoverable.has(source.entityKey)
    );
    const activeIds = new Set(activeSources.map((source) => source.id));
    for (const [id, controller] of searchGrants) {
      if (!activeIds.has(id)) {
        controller.abort();
        searchGrants.delete(id);
      }
    }
    const enabled = activeSources.map((source) => {
      const grant = searchGrants.get(source.id) ?? new AbortController();
      searchGrants.set(source.id, grant);
      return { signal: grant.signal, source };
    });
    const previous = store.get(adminSearchContextAtom);
    if (
      previous?.signal === searchController.signal &&
      enabled.length === previous.sources.length &&
      enabled.every(
        (entry, index) => entry.signal === previous.sources[index]?.signal
      )
    ) {
      return;
    }
    store.set(adminSearchContextAtom, {
      hasRegisteredSources: sources.length > 0,
      locale: translations.resolvedLanguage ?? translations.language ?? "en",
      signal: searchController.signal,
      sources: enabled,
    });
  };
  const resetSearch = (active: boolean) => {
    searchController?.abort();
    for (const grant of searchGrants.values()) {
      grant.abort();
    }
    searchGrants.clear();
    searchController = active ? new AbortController() : null;
    if (active) {
      syncSearchSources();
    } else {
      store.set(adminSearchContextAtom, null);
    }
  };
  registerAdminDefaultTranslations(translations);
  const session = createAdminDataSession(registry, store, cache, { realtime });
  const bindings = Object.freeze(
    Object.fromEntries(
      Object.entries(routes).map(([view, binding]) => [
        view,
        Object.freeze({ ...binding }),
      ])
    )
  ) as AdminRouteBindings;
  const routeIds = new Set(Object.values(bindings).map(({ id }) => id));
  if (
    routeIds.size !== 4 ||
    Object.values(bindings).some(({ id, path }) => !id || !path)
  ) {
    throw new Error(
      "Admin routes require four distinct IDs and navigation paths."
    );
  }
  if (
    registry.entities.some(
      (entity) => (entity.pageSize ?? 25) > session.policy.maxPageSize
    )
  ) {
    throw new Error("Entity page size exceeds application maximum.");
  }
  let location: AdminEntityLocation | null = null;
  let destination: AdminEntityLocation | null = null;
  let destinationHref: string | null = null;
  let navigation = 0;
  let pending: Promise<void> = Promise.resolve();
  let activeKey: string | null = null;
  let router: AnyRouter | null = null;
  let disconnect: (() => void) | null = null;
  let paused = false;
  let listSearch: unknown = {};
  const hydrateListQuery = (
    next: AdminEntityLocation | null,
    routeLocation?: { search: unknown }
  ) => {
    const entity = next ? registry.get(next.entity) : undefined;
    if (next?.view !== "list" || !entity) {
      return;
    }
    listSearch = routeLocation?.search ?? router?.state.location.search;
    const query = readAdminListSearch(
      listSearch,
      entity,
      session.policy.maxPageSize,
      translations.resolvedLanguage ?? translations.language ?? "en"
    );
    store.set(adminListQueriesAtom, (queries) => ({
      ...queries,
      [entity.key]: query,
    }));
  };
  const activate = () => {
    const entity = location ? registry.get(location.entity) : undefined;
    const queries = store.get(adminListQueriesAtom);
    const query =
      entity && Object.hasOwn(queries, entity.key)
        ? queries[entity.key]
        : undefined;
    const request = location
      ? {
          ...location,
          query: {
            ...(query ?? {
              ...defaultAdminListQuery,
              pageSize: entity?.pageSize ?? defaultAdminListQuery.pageSize,
            }),
            locale:
              translations.resolvedLanguage ?? translations.language ?? "en",
          },
        }
      : null;
    const key = request ? adminDataRequestKey(request) : "";
    if (activeKey === key) {
      return pending;
    }
    activeKey = key;
    pending = session.activate(request);
    return pending;
  };
  const select = (next: AdminEntityLocation | null) => {
    location = next;
    return activate();
  };
  const clampPage = () => {
    const snapshot = store.get(session.snapshotAtom);
    if (
      location?.view !== "list" ||
      snapshot.entity !== location.entity ||
      !isAdminDataFresh(snapshot)
    ) {
      return;
    }
    const last = Math.max(
      1,
      Math.ceil(snapshot.total / snapshot.query.pageSize)
    );
    const entityKey = snapshot.entity;
    if (entityKey && snapshot.query.page > last) {
      const entity = registry.get(entityKey);
      if (entity && router) {
        void router.navigate({
          params: { entity: entityKey },
          replace: true,
          resetScroll: false,
          search: adminListSearch(
            { ...snapshot.query, page: last },
            entity,
            listSearch
          ),
          to: adminRouteTarget(bindings, "list", entityKey).path,
        });
      }
    }
  };
  const languageChanged = () => {
    resetSearch(true);
    void activate();
  };
  const connect = () => {
    if (disconnect || !router || session.diagnostics().disposed) {
      return;
    }
    resetSearch(true);
    const currentRouter = router;
    const subscriptions = [
      currentRouter.subscribe("onBeforeLoad", (event) => {
        resetSearch(true);
        navigation += 1;
        destinationHref = event.toLocation.href;
        destination = adminRouteLocation(
          bindings,
          currentRouter.matchRoutes(event.toLocation).at(-1)
        );
        // Keep the current screen intact while host guards decide whether
        // navigation is allowed. Only admitted loaders may replace its data.
      }),
      currentRouter.subscribe("onResolved", () => {
        if (!adminRouteLocation(bindings, currentRouter.state.matches.at(-1))) {
          store.set(adminPageCommandsAtom, null);
          void select(null);
        }
      }),
      store.sub(session.snapshotAtom, clampPage),
      store.sub(registry.discoverableKeysAtom, syncSearchSources),
    ];
    translations.on("languageChanged", languageChanged);
    const unregister = session.onDispose(() => {
      disconnect?.();
      location = null;
    });
    disconnect = () => {
      resetSearch(false);
      unregister();
      for (const unsubscribe of subscriptions) {
        unsubscribe();
      }
      translations.off("languageChanged", languageChanged);
      disconnect = null;
    };
    if (paused) {
      paused = false;
      void currentRouter.invalidate();
    }
  };
  const pause = () => {
    paused = true;
    disconnect?.();
    location = null;
    destination = null;
    destinationHref = null;
    listSearch = {};
    navigation += 1;
    activeKey = null;
    session.pause();
  };
  const runtime = {
    NotFound,
    /** Attach exactly one application-owned router; no second route tree is created. */
    attach: <TRouter extends AnyRouter>(host: TRouter) => {
      if (router && router !== host) {
        throw new Error("An admin runtime can only attach to one router.");
      }
      if (session.diagnostics().disposed) {
        throw new Error("The admin application has been disposed.");
      }
      for (const [view, binding] of Object.entries(bindings).flatMap(
        ([kind, target]) =>
          [target, ...(target.variants ?? [])].map(
            (variant) => [kind, variant] as const
          )
      )) {
        const route = host.routesById[binding.id];
        if (!route || route.fullPath !== binding.path) {
          throw new Error(
            `Admin route binding does not match the host router: ${binding.id}`
          );
        }
        // Route-loader caching is not the entity cache. In particular, a
        // speculative preload must not suppress activation on real navigation.
        const hostLoaderDeps = route.options.loaderDeps;
        route.update({
          preloadStaleTime: 0,
          shouldReload: true,
          staleTime: 0,
          ...(view === "list"
            ? {
                loaderDeps: ({
                  search,
                }: {
                  search: Record<string, unknown>;
                }) => ({
                  ...hostLoaderDeps?.({ search }),
                  beznyCollectionQuery: {
                    filters: search.filters,
                    page: search.page,
                    pageSize: search.pageSize,
                    sort: search.sort,
                  },
                }),
              }
            : {}),
        });
      }
      router = host;
      connect();
      return { ...runtime, router: host };
    },
    connect,
    dispose: session.dispose,
    i18n: translations,
    /** Use as a file route's loader. Preloads never mutate visible admin state. */
    loader:
      (view: AdminEntityView) =>
      async ({
        params,
        preload,
        abortController,
        location: routeLocation,
      }: {
        params: Record<string, string | undefined>;
        preload: boolean;
        abortController?: AbortController;
        location?: { search: unknown; href?: string };
      }) => {
        if (
          preload ||
          abortController?.signal.aborted ||
          session.diagnostics().disposed
        ) {
          return;
        }
        const next = adminRouteLocation(bindings, {
          params,
          routeId: adminRouteTarget(bindings, view, params.entity ?? "").id,
        });
        if (routeLocation?.href && routeLocation.href !== destinationHref) {
          return;
        }
        if (JSON.stringify(next) !== JSON.stringify(destination)) {
          return;
        }
        if (JSON.stringify(next) !== JSON.stringify(location)) {
          store.set(adminPageCommandsAtom, null);
        }
        hydrateListQuery(next, routeLocation);
        const generation = navigation;
        const cancel = () => {
          if (generation === navigation) {
            void select(null);
          }
        };
        abortController?.signal.addEventListener("abort", cancel, {
          once: true,
        });
        try {
          const read = select(next);
          // A page-only navigation already has a usable collection on screen.
          // Commit the route without activating its pending boundary; the
          // session still owns cancellation and the eventual atomic row swap.
          if (store.get(session.snapshotAtom).retainedPage) {
            return;
          }
          await read;
          // A response can clamp a now-empty last page and start another read.
          // Do not finish the loader until the current navigation has settled.
          let observed: Promise<void>;
          do {
            observed = pending;
            // oxlint-disable-next-line no-await-in-loop -- Wait for response-driven pagination to settle on this navigation.
            await observed;
            if (generation !== navigation || abortController?.signal.aborted) {
              break;
            }
          } while (observed !== pending);
        } finally {
          abortController?.signal.removeEventListener("abort", cancel);
        }
      },
    pause,
    registry,
    routes: bindings,
    session,
    store,
  };
  return runtime;
};
export type AdminRuntime = ReturnType<typeof createAdminRuntime>;
