import { atom } from "jotai";
import type { Atom } from "jotai";

import { adminActionRequestAtom } from "./admin-action-request.js";
import { AdminDataUnavailableError } from "./admin-data-adapter.js";
import type {
  AdminListQuery,
  AdminRecordEnvelope,
} from "./admin-data-adapter.js";
import type { AdminDataSnapshot } from "./admin-data-snapshot.js";
import { adminDataReadStatus } from "./admin-data-snapshot.js";
import type {
  AdminEntity,
  AdminEntityRegistry,
  AdminEntityView,
  AdminStore,
} from "./admin-entity-model.js";
import {
  adminPageCommandsAtom,
  adminSelectionAtom,
} from "./admin-entity-model.js";
import { adminListQueriesAtom } from "./admin-list-state.js";
import { createAdminRealtimeSubscription } from "./admin-realtime-subscription.js";
import type { AdminRealtimeSnapshot } from "./admin-realtime-subscription.js";
import { serializeAdminRecords } from "./admin-record-serialization.js";
import { adminSortKey, readAdminSort } from "./admin-sort-model.js";

export type { AdminRealtimeSnapshot } from "./admin-realtime-subscription.js";

export interface AdminDataSessionOptions {
  /** Adapter subscription support is enabled by default when provided. */
  realtime?: boolean;
}
export interface AdminCachePolicy {
  maxEntries: number;
  maxBytes: number;
  ttlMs: number;
  maxPageSize: number;
}
export const defaultAdminCachePolicy: AdminCachePolicy = {
  maxBytes: 2_000_000,
  maxEntries: 8,
  maxPageSize: 100,
  ttlMs: 30_000,
};
export interface AdminDataRequest {
  entity: string;
  view: AdminEntityView;
  recordId?: string;
  routeScope?: string;
  query: AdminListQuery;
}
export type { AdminDataSnapshot } from "./admin-data-snapshot.js";
export {
  adminDataActivityPhase,
  isAdminDataFresh,
  adminDataReadStatus,
} from "./admin-data-snapshot.js";
export type { AdminDataActivityPhase } from "./admin-data-snapshot.js";

export const defaultAdminListQuery: AdminListQuery = {
  filters: {},
  locale: "en",
  page: 1,
  pageSize: 25,
};
const maxTimerDelayMs = 2_147_483_647;
const disposeResources = (listeners: readonly (() => void)[]) => {
  const errors: unknown[] = [];
  for (const listener of listeners) {
    try {
      listener();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) {
    throw new AggregateError(errors, "Failed to dispose some admin resources.");
  }
};
const emptySnapshot = (): AdminDataSnapshot => ({
  entity: null,
  error: null,
  items: [],
  key: "",
  query: defaultAdminListQuery,
  references: [],
  status: "idle",
  total: 0,
});
export const adminDataRequestKey = (request: AdminDataRequest) =>
  JSON.stringify([
    request.entity,
    request.view,
    request.recordId,
    request.routeScope,
    request.query.page,
    request.query.pageSize,
    request.query.locale,
    adminSortKey(request.query.sort),
    Object.entries(request.query.filters).toSorted(([first], [second]) =>
      first.localeCompare(second)
    ),
  ]);

const sameCollection = (first: AdminDataRequest, second: AdminDataRequest) =>
  first.view === "list" &&
  second.view === "list" &&
  adminDataRequestKey({ ...first, query: { ...first.query, page: 1 } }) ===
    adminDataRequestKey({ ...second, query: { ...second.query, page: 1 } });

const previousCollectionPage = (
  active: AdminDataRequest | null,
  request: AdminDataRequest | null,
  current: AdminDataSnapshot
) => {
  if (!active || !request || !sameCollection(active, request)) {
    return;
  }
  return (
    current.retainedPage ??
    (current.status === "ready" && current.query.page !== request.query.page
      ? current
      : undefined)
  );
};

/** Race cancellation even for an adapter that forgets to honor its signal. */
const abortable = async <T>(
  operation: Promise<T>,
  signal: AbortSignal
): Promise<T> => {
  const { promise, reject } = Promise.withResolvers<never>();
  const abort = () =>
    reject(new DOMException("Request cancelled", "AbortError"));
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) {
    abort();
  }
  try {
    return await Promise.race([operation, promise]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
};

const validListQuery = (query: AdminListQuery, policy: AdminCachePolicy) =>
  Number.isSafeInteger(query.page) &&
  query.page >= 1 &&
  Number.isSafeInteger(query.pageSize) &&
  query.pageSize >= 1 &&
  query.pageSize <= policy.maxPageSize;
const listQueryError = (
  query: AdminListQuery,
  policy: AdminCachePolicy,
  entity: AdminEntity
) => {
  if (!validListQuery(query, policy)) {
    return "Invalid pagination query.";
  }
  if (
    query.sort !== undefined &&
    readAdminSort(query.sort, entity.sorting) === null
  ) {
    return "Invalid sorting query.";
  }
  return null;
};
const loadAdapterData = async (
  entity: AdminEntity,
  request: AdminDataRequest,
  signal: AbortSignal
) => {
  if (request.view === "list") {
    return await abortable(
      entity.adapter.list(request.query, {
        locale: request.query.locale,
        ...(request.routeScope ? { routeScope: request.routeScope } : {}),
        signal,
      }),
      signal
    );
  }
  if (!entity.adapter.get) {
    throw new Error(`Detail unavailable: ${entity.key}`);
  }
  const record = await abortable(
    entity.adapter.get(request.recordId ?? "", {
      locale: request.query.locale,
      ...(request.routeScope ? { routeScope: request.routeScope } : {}),
      signal,
    }),
    signal
  );
  return { items: record ? [record] : [], total: record ? 1 : 0 };
};

/** One application-owned Jotai snapshot and a size/TTL-bounded server-data cache. */
export const createAdminDataSession = (
  registry: AdminEntityRegistry,
  store: AdminStore,
  configuration: Partial<AdminCachePolicy> = {},
  options: AdminDataSessionOptions = {}
) => {
  const policy = { ...defaultAdminCachePolicy, ...configuration };
  for (const [name, value] of Object.entries(policy)) {
    if (!Number.isSafeInteger(value) || value <= 0) {
      throw new Error(`Invalid cache policy ${name}`);
    }
  }
  if (policy.ttlMs > maxTimerDelayMs) {
    throw new Error("Invalid cache policy ttlMs");
  }
  const snapshotAtom = atom<AdminDataSnapshot>(emptySnapshot());
  const realtimeAtom = atom<AdminRealtimeSnapshot>({
    entity: null,
    error: null,
    status: "inactive",
  });
  const cache = new Map<
    string,
    { snapshot: AdminDataSnapshot; expires: number; bytes: number }
  >();
  const mutationControllers = new Set<AbortController>();
  const operations = new Map<string, symbol>();
  const disposalCallbacks = new Set<() => void>();
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | null = null;
  let active: AdminDataRequest | null = null;
  let generation = 0;
  let disposed = false;
  const publish = (snapshot: AdminDataSnapshot) => {
    const previous = store.get(snapshotAtom);
    if (previous.entity && previous.entity !== snapshot.entity) {
      const entity = registry.get(previous.entity);
      if (entity) {
        store.set(entity.records, []);
      }
    }
    const entity = snapshot.entity ? registry.get(snapshot.entity) : undefined;
    if (entity) {
      store.set(entity.records, snapshot.references);
    }
    store.set(snapshotAtom, snapshot);
  };
  const scheduleExpiry = () => {
    clearTimeout(expiryTimer);
    expiryTimer = undefined;
    if (cache.size === 0) {
      return;
    }
    let nextExpiry = Number.POSITIVE_INFINITY;
    for (const entry of cache.values()) {
      nextExpiry = Math.min(nextExpiry, entry.expires);
    }
    expiryTimer = setTimeout(
      () => {
        for (const [key, entry] of cache) {
          if (entry.expires <= Date.now()) {
            cache.delete(key);
          }
        }
        scheduleExpiry();
      },
      Math.min(maxTimerDelayMs, Math.max(1, nextExpiry - Date.now()))
    );
  };
  const cacheBytes = () =>
    [...cache.values()].reduce((total, entry) => total + entry.bytes, 0);
  const putCache = (snapshot: AdminDataSnapshot) => {
    const keyBytes = snapshot.key.length * 2;
    const serialized = serializeAdminRecords(
      snapshot.items,
      policy.maxBytes - keyBytes
    );
    const bytes = serialized.bytes + keyBytes;
    const canonical = Object.freeze({
      ...snapshot,
      items: serialized.items,
      references: Object.freeze(
        serialized.items.map(({ id, label }) => Object.freeze({ id, label }))
      ),
    });
    cache.delete(snapshot.key);
    cache.set(snapshot.key, {
      bytes,
      expires: Date.now() + policy.ttlMs,
      snapshot: canonical,
    });
    while (cache.size > policy.maxEntries || cacheBytes() > policy.maxBytes) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      cache.delete(oldest);
    }
    scheduleExpiry();
    return canonical;
  };
  const cancelRead = () => {
    generation += 1;
    const cancelledGeneration = generation;
    const pending = controller;
    controller = null;
    pending?.abort();
    return cancelledGeneration;
  };
  const invalidate = (entity: string) => {
    for (const [key, entry] of cache) {
      if (entry.snapshot.entity === entity) {
        cache.delete(key);
      }
    }
    scheduleExpiry();
  };
  const publishUnavailableData = (entity: string, error: unknown) => {
    const request = active;
    if (
      disposed ||
      !request ||
      request.entity !== entity ||
      request.view === "create"
    ) {
      return;
    }
    const cancelledGeneration = cancelRead();
    if (disposed || active !== request || generation !== cancelledGeneration) {
      return;
    }
    publish({
      ...emptySnapshot(),
      entity,
      error: error instanceof Error ? error.message : "Unable to load records.",
      key: adminDataRequestKey(request),
      query: request.query,
      status: "error",
    });
  };
  const realtime = createAdminRealtimeSubscription({
    canRefresh: () =>
      active?.view === "list" ||
      active?.view === "detail" ||
      (active?.view === "update" &&
        adminDataReadStatus(store.get(snapshotAtom)) === "loading"),
    check: (signal) => {
      const current = active;
      const probe = disposed
        ? undefined
        : registry.get(current?.entity ?? "")?.adapter.check;
      if (!current || !probe) {
        // Unreachable for probing leases; treat as stale so nothing is skipped.
        return Promise.resolve(true);
      }
      return probe({ locale: current.query.locale, signal });
    },
    invalidate,
    isReading: () => controller !== null,
    publish: (snapshot) => store.set(realtimeAtom, snapshot),
    refresh: async () => {
      if (active) {
        // oxlint-disable-next-line no-use-before-define -- Lazy callback runs after construction; refresh must reuse normal activation without replacing the lease.
        await activateRequest(active, true, "background");
      }
    },
    setChecking: (checking) => {
      const snapshot = store.get(snapshotAtom);
      if (!checking) {
        if (snapshot.checking) {
          store.set(
            snapshotAtom,
            Object.freeze({ ...snapshot, checking: false })
          );
        }
        return;
      }
      if (
        disposed ||
        !active ||
        snapshot.status !== "ready" ||
        snapshot.entity !== active.entity ||
        snapshot.refreshing ||
        snapshot.checking
      ) {
        return;
      }
      store.set(snapshotAtom, Object.freeze({ ...snapshot, checking: true }));
    },
    supportsCheck: () =>
      Boolean(
        !disposed && active && registry.get(active.entity)?.adapter.check
      ),
    unavailable: publishUnavailableData,
  });
  const isCurrent = (pending: AbortController, requestGeneration: number) =>
    !disposed && !pending.signal.aborted && generation === requestGeneration;
  const fetchSnapshot = async (
    entity: AdminEntity,
    request: AdminDataRequest,
    key: string,
    retainedPage: AdminDataSnapshot | undefined,
    reloadOrigin: NonNullable<AdminDataSnapshot["reloadOrigin"]>
  ) => {
    const { query } = request;
    realtime.reading();
    const previous = store.get(snapshotAtom);
    const retained = previous.key === key && previous.status === "ready";
    if (retained) {
      publish(
        Object.freeze({
          ...previous,
          checking: false,
          refreshing: true,
          reloadOrigin,
        })
      );
    } else {
      publish({
        ...emptySnapshot(),
        entity: entity.key,
        key,
        query,
        status: "loading",
        ...(retainedPage && { retainedPage }),
      });
    }
    const requestGeneration = generation;
    const realtimeRevision = realtime.revision();
    const pending = new AbortController();
    controller = pending;
    try {
      const { items, total } = await loadAdapterData(
        entity,
        request,
        pending.signal
      );
      if (
        !isCurrent(pending, requestGeneration) ||
        realtimeRevision !== realtime.revision()
      ) {
        return;
      }
      const snapshot: AdminDataSnapshot = {
        entity: entity.key,
        error: null,
        items,
        key,
        query,
        references: items.map(({ id, label }) => ({ id, label })),
        status: "ready",
        total,
      };
      publish(putCache(snapshot));
    } catch (error) {
      if (
        !isCurrent(pending, requestGeneration) ||
        realtimeRevision !== realtime.revision()
      ) {
        return;
      }
      const message =
        error instanceof Error ? error.message : "Unable to load records.";
      if (retained && !(error instanceof AdminDataUnavailableError)) {
        const retainedResult: AdminDataSnapshot = {
          ...previous,
          error: message,
          refreshing: false,
        };
        delete retainedResult.reloadOrigin;
        publish(Object.freeze(retainedResult));
      } else {
        publish({
          ...emptySnapshot(),
          entity: entity.key,
          error: message,
          key,
          query,
          status: "error",
          ...(retainedPage &&
            !(error instanceof AdminDataUnavailableError) && { retainedPage }),
        });
      }
    } finally {
      if (controller === pending) {
        controller = null;
      }
      realtime.settled();
    }
  };
  const cachedSnapshot = (key: string, force: boolean) => {
    const cached = cache.get(key);
    if (force || !cached || cached.expires <= Date.now()) {
      return null;
    }
    cache.delete(key);
    cache.set(key, cached);
    return cached.snapshot;
  };
  const activateValidatedRequest = async (
    entity: AdminEntity,
    request: AdminDataRequest,
    force: boolean,
    retainedPage: AdminDataSnapshot | undefined,
    reloadOrigin: NonNullable<AdminDataSnapshot["reloadOrigin"]>
  ) => {
    const key = adminDataRequestKey(request);
    const { query } = request;
    const activationGeneration = generation;
    realtime.activate(
      options.realtime === false ? undefined : entity,
      query.locale
    );
    if (disposed || active !== request || generation !== activationGeneration) {
      return;
    }
    if (request.view === "create") {
      publish({ ...emptySnapshot(), entity: entity.key, key, query });
      return;
    }
    const failure = realtime.dataFailure();
    if (failure) {
      publishUnavailableData(entity.key, failure.error);
      return;
    }
    const cached = cachedSnapshot(key, force);
    if (cached) {
      // A cache hit reuses data, never the identity of an abandoned presentation.
      publish(Object.freeze({ ...cached }));
      return;
    }
    cache.delete(key);
    await fetchSnapshot(entity, request, key, retainedPage, reloadOrigin);
  };
  const activateRequest = async (
    request: AdminDataRequest | null,
    force: boolean,
    reloadOrigin: NonNullable<AdminDataSnapshot["reloadOrigin"]> = "background"
  ): Promise<void> => {
    if (disposed) {
      return;
    }
    const key = request ? adminDataRequestKey(request) : "";
    if (!force && active && key === adminDataRequestKey(active)) {
      return;
    }
    const retainedPage = previousCollectionPage(
      active,
      request,
      store.get(snapshotAtom)
    );
    cancelRead();
    if (active && adminDataRequestKey(active) !== key) {
      store.set(adminSelectionAtom, null);
    }
    active = request;
    const entity = request ? registry.get(request.entity) : undefined;
    if (!request || !entity || !entity.screens[request.view]) {
      realtime.stop();
      publish({
        ...emptySnapshot(),
        entity: entity?.key ?? null,
        key,
        ...(request ? { query: request.query } : {}),
      });
      return;
    }
    const { query } = request;
    const queryError = listQueryError(query, policy, entity);
    if (queryError) {
      realtime.stop();
      publish({
        ...emptySnapshot(),
        entity: entity.key,
        error: queryError,
        key,
        query,
        status: "error",
      });
      return;
    }
    await activateValidatedRequest(
      entity,
      request,
      force,
      retainedPage,
      reloadOrigin
    );
  };
  const activate = async (request: AdminDataRequest | null, force = false) => {
    await activateRequest(request, force);
  };
  const mutate = async <T>(
    entity: AdminEntity,
    operation: (signal: AbortSignal) => Promise<T>,
    affected: readonly string[] = [entity.key]
  ): Promise<T> => {
    if (disposed) {
      throw new Error("The admin application has been disposed.");
    }
    if (mutationControllers.size >= policy.maxEntries) {
      throw new Error("Too many concurrent mutations.");
    }
    const pending = new AbortController();
    mutationControllers.add(pending);
    try {
      const result = await abortable(operation(pending.signal), pending.signal);
      if (disposed || pending.signal.aborted) {
        throw new DOMException("Request cancelled", "AbortError");
      }
      for (const key of affected) {
        invalidate(key);
      }
      if (active && affected.includes(active.entity)) {
        await activate(active, true);
      }
      if (disposed || pending.signal.aborted) {
        throw new DOMException("Request cancelled", "AbortError");
      }
      return result;
    } finally {
      mutationControllers.delete(pending);
    }
  };
  const findEntity = (key: string) => {
    const entity = registry.get(key);
    if (!entity) {
      throw new Error(`Unknown entity: ${key}`);
    }
    return entity;
  };
  const pause = () => {
    realtime.stop();
    cancelRead();
    for (const pending of mutationControllers) {
      pending.abort();
    }
    mutationControllers.clear();
    operations.clear();
    clearTimeout(expiryTimer);
    expiryTimer = undefined;
    cache.clear();
    active = null;
    publish({ ...emptySnapshot(), status: disposed ? "disposed" : "idle" });
    store.set(adminSelectionAtom, null);
    store.set(adminPageCommandsAtom, null);
    store.set(adminActionRequestAtom, null);
    store.set(adminListQueriesAtom, {});
  };
  const boundedMutationRecord = (record: AdminRecordEnvelope) => {
    const [canonical] = serializeAdminRecords([record], policy.maxBytes).items;
    if (!canonical) {
      throw new Error("Adapter did not return a mutation record.");
    }
    return canonical;
  };
  const snapshotReader: Atom<AdminDataSnapshot> = snapshotAtom;
  const realtimeReader: Atom<AdminRealtimeSnapshot> = realtimeAtom;
  return {
    activate,
    create: async (key: string, values: unknown) => {
      const routeScope = active?.routeScope;
      const entity = findEntity(key);
      const { create } = entity.adapter;
      if (!create) {
        throw new Error(`Creation unavailable: ${key}`);
      }
      return boundedMutationRecord(
        await mutate(entity, (signal) =>
          create(values, { signal, ...(routeScope ? { routeScope } : {}) })
        )
      );
    },
    diagnostics: () => ({
      activeRecords: store.get(snapshotAtom).items.length,
      cacheBytes: cacheBytes(),
      cacheEntries: cache.size,
      cachedRecords: [...cache.values()].reduce(
        (total, entry) => total + entry.snapshot.items.length,
        0
      ),
      disposed,
      expiryScheduled: expiryTimer !== undefined,
      pendingRequests: Number(controller !== null) + mutationControllers.size,
      subscriptions: disposalCallbacks.size,
      ...realtime.diagnostics(),
    }),
    dispose: () => {
      if (disposed) {
        return;
      }
      disposed = true;
      pause();
      const listeners = [
        ...disposalCallbacks,
        ...registry.entities.map((entity) => () => {
          entity.adapter.dispose?.();
        }),
      ];
      disposalCallbacks.clear();
      disposeResources(listeners);
    },
    /** Abortable host operations share mutation bounds; results are never cached. */
    execute: async <T>(
      key: string,
      operationId: string,
      operation: (request: {
        signal: AbortSignal;
        locale: string;
      }) => Promise<T>,
      affected: readonly string[] = [key],
      callerSignal?: AbortSignal
    ): Promise<T> => {
      const entity = findEntity(key);
      for (const affectedKey of affected) {
        findEntity(affectedKey);
      }
      const identity = JSON.stringify([key, operationId]);
      if (operations.has(identity)) {
        throw new Error("Operation already pending.");
      }
      const owner = Symbol(identity);
      operations.set(identity, owner);
      try {
        return await mutate(
          entity,
          (signal) => {
            const combined = callerSignal
              ? AbortSignal.any([signal, callerSignal])
              : signal;
            combined.throwIfAborted();
            return abortable(
              operation({
                locale: store.get(snapshotAtom).query.locale,
                signal: combined,
              }),
              combined
            );
          },
          affected
        );
      } finally {
        if (operations.get(identity) === owner) {
          operations.delete(identity);
        }
      }
    },
    invalidate,
    onDispose: (listener: () => void) => {
      disposalCallbacks.add(listener);
      return () => {
        disposalCallbacks.delete(listener);
      };
    },
    pause,
    policy,
    realtimeAtom: realtimeReader,
    refresh: async () => {
      realtime.retry();
      if (active) {
        // A public refresh is always operator-initiated recovery or reload.
        await activateRequest(active, true, "explicit");
      }
    },
    remove: async (key: string, ids: readonly string[]) => {
      const entity = findEntity(key);
      const { remove } = entity.adapter;
      if (!remove) {
        throw new Error(`Deletion unavailable: ${key}`);
      }
      await mutate(entity, (signal) => remove(ids, { signal }));
    },
    snapshotAtom: snapshotReader,
    update: async (
      key: string,
      id: string,
      values: unknown,
      initialRecord?: unknown
    ) => {
      const entity = findEntity(key);
      const { update } = entity.adapter;
      if (!update) {
        throw new Error(`Updates unavailable: ${key}`);
      }
      const routeScope = active?.routeScope;
      const result = await mutate(entity, (signal) =>
        update(id, values, {
          signal,
          ...(routeScope ? { routeScope } : {}),
          ...(initialRecord === undefined ? {} : { initialRecord }),
        })
      );
      return result === undefined ? undefined : boundedMutationRecord(result);
    },
  };
};
export type AdminDataSession = ReturnType<typeof createAdminDataSession>;
