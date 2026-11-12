import type {
  AdminDataAdapter,
  AdminAdapterRequest,
  AdminEntitySubscription,
  AdminSubscriptionObserver,
  AdminListResult,
} from "@bezny/admin/adapters";
import { createMemoryHistory } from "@tanstack/react-router";
import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAdminRuntime } from "../src/admin-application-runtime.js";
import { defineAdminEntity } from "../src/admin-data-adapter.js";
import { createAdminDataSession } from "../src/admin-data-session.js";
import type {
  AdminDataRequest,
  AdminDataSession,
} from "../src/admin-data-session.js";
import { createAdminEntityRegistry } from "../src/admin-entity-model.js";
import { createAdminApplication } from "../src/admin-entity-routing.js";

interface RecordData {
  id: string;
  label: string;
}
const Screen = () => null;
const sessions: AdminDataSession[] = [];
const request = (
  entity = "examples",
  page = 1,
  locale = "en"
): AdminDataRequest => ({
  entity,
  query: { filters: {}, locale, page, pageSize: 2 },
  view: "list",
});
const fixture = (
  options: {
    list?: AdminDataAdapter<RecordData, string>["list"];
    subscribe?: AdminEntitySubscription | false;
    realtime?: boolean;
  } = {}
) => {
  const record = { id: "1", label: "Original" };
  const leases: {
    observer: AdminSubscriptionObserver;
    request: AdminAdapterRequest;
    cleanup: ReturnType<typeof vi.fn<() => void>>;
  }[] = [];
  const subscribe = vi.fn<AdminEntitySubscription>(
    options.subscribe ||
      ((observer, subscriptionRequest) => {
        const cleanup = vi.fn<() => void>();
        leases.push({ cleanup, observer, request: subscriptionRequest });
        return cleanup;
      })
  );
  const list = vi.fn<AdminDataAdapter<RecordData, string>["list"]>(
    options.list ?? (() => Promise.resolve({ items: [record], total: 4 }))
  );
  const get = vi.fn<AdminDataAdapter<RecordData, string>["get"]>(() =>
    Promise.resolve(record)
  );
  const definitions = ["examples", "others"].map((key) =>
    defineAdminEntity({
      adapter: {
        create: (label: string) => Promise.resolve({ id: "new", label }),
        get,
        list,
        ...(options.subscribe === false ? {} : { subscribe }),
        update: (id: string, label: string) => Promise.resolve({ id, label }),
      },
      key,
      label: key,
      parseValues: (value: unknown) => {
        if (typeof value !== "string") {
          throw new TypeError("Expected text");
        }
        return value;
      },
      reference: (value: RecordData) => value,
      screens: { create: Screen, detail: Screen, list: Screen, update: Screen },
      singularLabel: key,
    })
  );
  const store = createStore();
  const session = createAdminDataSession(
    createAdminEntityRegistry(definitions),
    store,
    {},
    { realtime: options.realtime ?? true }
  );
  sessions.push(session);
  return { definitions, get, leases, list, record, session, store, subscribe };
};
const leaseAt = (leases: ReturnType<typeof fixture>["leases"], index = 0) => {
  const lease = leases[index];
  if (!lease) {
    throw new Error("Missing subscription lease");
  }
  return lease;
};
const flush = async () => {
  await vi.advanceTimersByTimeAsync(1);
};

describe("optional realtime entity subscriptions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    for (const session of sessions.splice(0)) {
      session.dispose();
    }
    vi.useRealTimers();
  });

  it("keeps existing adapters unchanged and supports explicit opt-out", async () => {
    const old = fixture({ subscribe: false });
    const disabled = fixture({ realtime: false });
    await old.session.activate(request());
    await disabled.session.activate(request());
    expect(old.store.get(old.session.realtimeAtom).status).toBe("inactive");
    expect(disabled.subscribe).not.toHaveBeenCalled();
    expect(disabled.session.diagnostics().realtimeSubscriptions).toBe(0);
  });

  it("propagates opt-out through both application factories", async () => {
    const { definitions, subscribe } = fixture();
    const runtime = createAdminRuntime({
      entities: definitions,
      realtime: false,
    });
    const application = createAdminApplication({
      Root: Screen,
      entities: definitions,
      history: createMemoryHistory(),
      realtime: false,
    });
    sessions.push(runtime.session, application.session);
    await runtime.session.activate(request());
    await application.session.activate(request());
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("coalesces notifications and invalidates other cached pages/details", async () => {
    const { session, store, leases, list, get, record, subscribe } = fixture();
    await session.activate({ ...request(), recordId: "1", view: "detail" });
    await session.activate(request("examples", 2));
    await session.activate(request());
    record.label = "Realtime change";
    for (let event = 0; event < 100; event += 1) {
      leaseAt(leases).observer.onChange();
    }
    await flush();
    expect(list).toHaveBeenCalledTimes(3);
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe(
      "Realtime change"
    );
    await session.activate({ ...request(), recordId: "1", view: "detail" });
    expect(get).toHaveBeenCalledTimes(2);
    expect(subscribe).toHaveBeenCalledOnce();
  });

  it("does not publish an initial response made stale by an event during loading", async () => {
    const gate = Promise.withResolvers<AdminListResult<RecordData>>();
    let reads = 0;
    const { session, store, leases, list } = fixture({
      list: async () => {
        reads += 1;
        if (reads === 1) {
          return await gate.promise;
        }
        return { items: [{ id: "1", label: "Fresh" }], total: 1 };
      },
    });
    const published: string[] = [];
    const unsubscribe = store.sub(session.snapshotAtom, () => {
      for (const item of store.get(session.snapshotAtom).items) {
        published.push(item.label);
      }
    });
    const loading = session.activate(request());
    leaseAt(leases).observer.onChange();
    gate.resolve({ items: [{ id: "1", label: "Stale" }], total: 1 });
    await loading;
    await flush();
    unsubscribe();
    expect(published).not.toContain("Stale");
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Fresh");
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("queues one follow-up for events during refetch without repeatedly aborting the read", async () => {
    const gate = Promise.withResolvers<AdminListResult<RecordData>>();
    let reads = 0;
    let signal: AbortSignal | undefined;
    const { session, store, leases, list } = fixture({
      list: async (_, incoming) => {
        reads += 1;
        if (reads === 2) {
          ({ signal } = incoming);
          return await gate.promise;
        }
        return {
          items: [{ id: "1", label: reads === 1 ? "Initial" : "Latest" }],
          total: 1,
        };
      },
    });
    await session.activate(request());
    leaseAt(leases).observer.onChange();
    await flush();
    for (let event = 0; event < 20; event += 1) {
      leaseAt(leases).observer.onChange();
    }
    expect(store.get(session.snapshotAtom)).toMatchObject({
      items: [{ label: "Initial" }],
      status: "ready",
    });
    expect(signal?.aborted).toBeFalsy();
    gate.resolve({ items: [{ id: "1", label: "Intermediate" }], total: 1 });
    await flush();
    expect(list).toHaveBeenCalledTimes(3);
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Latest");
    expect(session.diagnostics().realtimeRefreshScheduled).toBeFalsy();
  });

  it("reuses leases across queries, but releases them on entity/locale changes and ignores late callbacks", async () => {
    const { session, store, leases, subscribe, list } = fixture();
    await session.activate(request());
    await session.activate(request("examples", 2));
    expect(subscribe).toHaveBeenCalledOnce();
    const first = leaseAt(leases);
    await session.activate(request("others"));
    expect({
      aborted: first.request.signal.aborted,
      cleanups: first.cleanup.mock.calls.length,
    }).toStrictEqual({ aborted: true, cleanups: 1 });
    first.observer.onChange();
    first.observer.onError(new Error("Late"));
    await flush();
    expect(list).toHaveBeenCalledTimes(3);
    expect(store.get(session.realtimeAtom)).toMatchObject({
      entity: "others",
      status: "active",
    });
    await session.activate(request("others", 1, "cs"));
    expect({
      aborted: leaseAt(leases, 1).request.signal.aborted,
      locale: leaseAt(leases, 2).request.locale,
    }).toStrictEqual({ aborted: true, locale: "cs" });
  });

  it("clears queued events on pause, unmount-style deactivation and disposal; remount starts a fresh lease", async () => {
    const { session, leases, list } = fixture();
    await session.activate(request());
    leaseAt(leases).observer.onChange();
    session.pause();
    await flush();
    expect(list).toHaveBeenCalledOnce();
    expect(session.diagnostics()).toMatchObject({
      realtimeRefreshScheduled: false,
      realtimeSubscriptions: 0,
    });
    await session.activate(request());
    await session.activate(null);
    expect(leaseAt(leases, 1).cleanup).toHaveBeenCalledOnce();
    await session.activate(request());
    session.dispose();
    session.dispose();
    leaseAt(leases, 2).observer.onChange();
    await flush();
    expect(leaseAt(leases, 2).cleanup).toHaveBeenCalledOnce();
    expect(session.diagnostics().realtimeSubscriptions).toBe(0);
  });

  it("revokes authoritative data and keeps the failure latched until explicit refresh", async () => {
    const { session, store, leases, list, subscribe } = fixture();
    await session.activate(request());
    const observed: string[] = [];
    leaseAt(leases).cleanup.mockImplementation(() => {
      observed.push(store.get(session.snapshotAtom).status);
    });
    const unsubscribe = store.sub(session.realtimeAtom, () => {
      if (store.get(session.realtimeAtom).status === "error") {
        observed.push(store.get(session.snapshotAtom).status);
      }
    });
    leaseAt(leases).observer.onError(new Error("Source unavailable"), {
      dataUnavailable: true,
    });
    unsubscribe();
    expect(observed).toStrictEqual(["error", "error"]);
    expect(store.get(session.snapshotAtom)).toMatchObject({
      items: [],
      references: [],
      status: "error",
      total: 0,
    });
    expect(session.diagnostics()).toMatchObject({
      activeRecords: 0,
      cacheEntries: 0,
      pendingRequests: 0,
    });
    await session.activate(request("examples", 2));
    expect({
      page: store.get(session.snapshotAtom).query.page,
      reads: list.mock.calls.length,
      status: store.get(session.snapshotAtom).status,
      subscriptions: subscribe.mock.calls.length,
    }).toStrictEqual({ page: 2, reads: 1, status: "error", subscriptions: 1 });
    await session.refresh();
    expect({
      reads: list.mock.calls.length,
      status: store.get(session.snapshotAtom).status,
      subscriptions: subscribe.mock.calls.length,
    }).toStrictEqual({ reads: 2, status: "ready", subscriptions: 2 });
  });

  it.each(["resolve", "reject"] as const)(
    "aborts a primary read and ignores its late %s after authoritative failure",
    async (settlement) => {
      const gate = Promise.withResolvers<AdminListResult<RecordData>>();
      const { session, store, leases, list } = fixture({
        list: () => gate.promise,
      });
      const loading = session.activate(request());
      leaseAt(leases).observer.onError(new Error("Source unavailable"), {
        dataUnavailable: true,
      });
      expect(list.mock.calls[0]?.[1].signal.aborted).toBeTruthy();
      if (settlement === "resolve") {
        gate.resolve({ items: [{ id: "old", label: "Stale" }], total: 1 });
      } else {
        gate.reject(new Error("Late rejected read"));
      }
      await loading;
      await flush();
      expect(store.get(session.snapshotAtom)).toMatchObject({
        items: [],
        status: "error",
      });
      expect(session.diagnostics().pendingRequests).toBe(0);
      expect(list).toHaveBeenCalledOnce();
    }
  );

  it("cancels scheduled refresh and ignores later events from an authoritative failed lease", async () => {
    const { session, store, leases, list } = fixture();
    await session.activate(request());
    const { observer } = leaseAt(leases);
    observer.onChange();
    observer.onError(new Error("Source unavailable"), {
      dataUnavailable: true,
    });
    observer.onChange();
    await flush();
    expect(list).toHaveBeenCalledOnce();
    expect(store.get(session.snapshotAtom).status).toBe("error");
    expect(session.diagnostics().realtimeRefreshScheduled).toBeFalsy();
  });

  it("does not start a primary read after synchronous authoritative setup failure", async () => {
    const cleanup = vi.fn<() => void>();
    const { session, store, list } = fixture({
      subscribe: (observer) => {
        observer.onError(undefined, { dataUnavailable: true });
        return cleanup;
      },
    });
    await session.activate(request());
    expect(list).not.toHaveBeenCalled();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      items: [],
      status: "error",
    });
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it.each(["entity", "locale", "pause", "reconnect", "dispose"] as const)(
    "ignores late authoritative failures after %s invalidation",
    async (change) => {
      const { session, store, leases } = fixture();
      await session.activate(request());
      const old = leaseAt(leases);
      if (change === "entity") {
        await session.activate(request("others"));
      } else if (change === "locale") {
        await session.activate(request("examples", 1, "cs"));
      } else if (change === "dispose") {
        session.dispose();
      } else {
        session.pause();
        if (change === "reconnect") {
          await session.activate(request());
        }
      }
      const before = store.get(session.snapshotAtom);
      old.observer.onError(new Error("Old authority"), {
        dataUnavailable: true,
      });
      old.observer.onChange();
      await flush();
      expect(store.get(session.snapshotAtom)).toBe(before);
      expect(old.cleanup).toHaveBeenCalledOnce();
    }
  );

  it("returns the actual committed operation result without reconnecting after source loss", async () => {
    const { session, store, leases, list, subscribe } = fixture();
    await session.activate(request());
    const gate = Promise.withResolvers<{ failedIds: string[] }>();
    const execute = vi.fn<() => Promise<{ failedIds: string[] }>>(
      () => gate.promise
    );
    const pending = session.execute("examples", "operate", execute);
    leaseAt(leases).observer.onError(new Error("Source unavailable"), {
      dataUnavailable: true,
    });
    const result = { failedIds: ["second"] };
    gate.resolve(result);
    await expect(pending).resolves.toBe(result);
    expect({
      reads: list.mock.calls.length,
      status: store.get(session.snapshotAtom).status,
      subscriptions: subscribe.mock.calls.length,
      writes: execute.mock.calls.length,
    }).toStrictEqual({
      reads: 1,
      status: "error",
      subscriptions: 1,
      writes: 1,
    });
    await session.refresh();
    expect({
      reads: list.mock.calls.length,
      writes: execute.mock.calls.length,
    }).toStrictEqual({ reads: 2, writes: 1 });
  });

  it("does not manufacture a primary-read failure for a create view", async () => {
    const { session, store, leases, list } = fixture();
    await session.activate({ ...request(), view: "create" });
    leaseAt(leases).observer.onError(new Error("Source unavailable"), {
      dataUnavailable: true,
    });
    expect(store.get(session.snapshotAtom).status).toBe("idle");
    expect(list).not.toHaveBeenCalled();
    await session.activate(request());
    expect(store.get(session.snapshotAtom).status).toBe("error");
    expect(list).not.toHaveBeenCalled();
  });

  it("does not publish failed authority into a replacement activation triggered by read cancellation", async () => {
    const gate = Promise.withResolvers<AdminListResult<RecordData>>();
    let replacement: Promise<void> | undefined;
    let first = true;
    const source = fixture({
      list: (_query, { signal }) => {
        if (first) {
          first = false;
          signal.addEventListener(
            "abort",
            () => {
              replacement = source.session.activate(request("others"));
            },
            { once: true }
          );
          return gate.promise;
        }
        return Promise.resolve({
          items: [{ id: "new", label: "Replacement" }],
          total: 1,
        });
      },
    });
    const loading = source.session.activate(request());
    leaseAt(source.leases).observer.onError(new Error("Old authority"), {
      dataUnavailable: true,
    });
    gate.resolve({ items: [{ id: "old", label: "Old" }], total: 1 });
    await loading;
    await replacement;
    expect(source.store.get(source.session.snapshotAtom)).toMatchObject({
      entity: "others",
      items: [{ id: "new" }],
      status: "ready",
    });
    expect(source.session.diagnostics().pendingRequests).toBe(0);
  });

  it("does not resume an abandoned activation after synchronous failure redirects its snapshot subscriber", async () => {
    let first = true;
    const source = fixture({
      subscribe: (observer) => {
        if (first) {
          first = false;
          observer.onError(new Error("Initial authority"), {
            dataUnavailable: true,
          });
        }
        return () => {};
      },
    });
    let replacement: Promise<void> | undefined;
    const unsubscribe = source.store.sub(source.session.snapshotAtom, () => {
      const snapshot = source.store.get(source.session.snapshotAtom);
      if (snapshot.entity === "examples" && snapshot.status === "error") {
        replacement = source.session.activate(request("others"));
      }
    });
    await source.session.activate(request());
    await replacement;
    unsubscribe();
    expect(source.store.get(source.session.snapshotAtom)).toMatchObject({
      entity: "others",
      status: "ready",
    });
    expect(source.list).toHaveBeenCalledOnce();
  });

  it("preserves ready data on stream failure, exposes the error and retries on explicit refresh", async () => {
    const { session, store, leases, subscribe } = fixture();
    await session.activate(request());
    leaseAt(leases).observer.onError(new Error("Disconnected"));
    expect(store.get(session.snapshotAtom).status).toBe("ready");
    expect(store.get(session.realtimeAtom)).toMatchObject({
      error: "Disconnected",
      status: "error",
    });
    expect(leaseAt(leases).cleanup).toHaveBeenCalledOnce();
    await session.refresh();
    expect(subscribe).toHaveBeenCalledTimes(2);
    expect(store.get(session.realtimeAtom).status).toBe("active");
  });

  it("still completes an invalidated initial read if the stream subsequently fails", async () => {
    const gate = Promise.withResolvers<AdminListResult<RecordData>>();
    let reads = 0;
    const { session, store, leases, subscribe } = fixture({
      list: async () => {
        reads += 1;
        if (reads === 1) {
          return await gate.promise;
        }
        return { items: [{ id: "1", label: "Recovered" }], total: 1 };
      },
    });
    const loading = session.activate(request());
    leaseAt(leases).observer.onChange();
    leaseAt(leases).observer.onError(new Error("Offline"));
    gate.resolve({ items: [{ id: "1", label: "Stale" }], total: 1 });
    await loading;
    await flush();
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Recovered");
    expect(store.get(session.realtimeAtom).status).toBe("error");
    expect(subscribe).toHaveBeenCalledOnce();
  });

  it("handles thrown and synchronous reported setup failures without breaking ordinary loading", async () => {
    const thrown = fixture({
      subscribe: () => {
        throw new Error("Setup failed");
      },
    });
    const cleanup = vi.fn<() => void>();
    const reported = fixture({
      subscribe: (observer) => {
        observer.onError(new Error("Rejected"));
        return cleanup;
      },
    });
    await thrown.session.activate(request());
    await reported.session.activate(request());
    expect(thrown.store.get(thrown.session.snapshotAtom).status).toBe("ready");
    expect(thrown.store.get(thrown.session.realtimeAtom).error).toBe(
      "Setup failed"
    );
    expect(cleanup).toHaveBeenCalledOnce();
    expect(reported.session.diagnostics().realtimeSubscriptions).toBe(0);
  });

  it("processes synchronous setup notifications and keeps the subscription bound to its adapter", async () => {
    const adapter: AdminDataAdapter<RecordData, string> = {
      get: () => Promise.resolve(null),
      list: () => Promise.resolve({ items: [], total: 0 }),
      subscribe(observer) {
        expect(this).toBe(adapter);
        observer.onChange();
        return () => {};
      },
    };
    const entity = defineAdminEntity({
      adapter,
      key: "examples",
      label: "Examples",
      parseValues: String,
      reference: (record) => record,
      singularLabel: "Example",
    });
    const store = createStore();
    const session = createAdminDataSession(
      createAdminEntityRegistry([entity]),
      store
    );
    sessions.push(session);
    await session.activate(request());
    await flush();
    expect(store.get(session.snapshotAtom).status).toBe("ready");
    expect(session.diagnostics().realtimeSubscriptions).toBe(1);
  });

  it("invalidates without refetching displayed edit/create forms so drafts are not replaced", async () => {
    const { session, leases, get, list } = fixture();
    await session.activate({ ...request(), recordId: "1", view: "update" });
    leaseAt(leases).observer.onChange();
    await flush();
    expect(get).toHaveBeenCalledOnce();
    await session.activate({ ...request(), view: "create" });
    leaseAt(leases).observer.onChange();
    await flush();
    expect(list).not.toHaveBeenCalled();
    await session.activate(request());
    await flush();
    expect(list).toHaveBeenCalledOnce();
  });

  it("refreshes active details and handles remote deletion through normal missing-record state", async () => {
    const { session, store, leases, get, record } = fixture();
    await session.activate({ ...request(), recordId: "1", view: "detail" });
    record.label = "Remote edit";
    leaseAt(leases).observer.onChange();
    await flush();
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Remote edit");
    get.mockResolvedValueOnce(null);
    leaseAt(leases).observer.onChange();
    await flush();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      items: [],
      status: "ready",
      total: 0,
    });
  });

  it("finishes the latest initial edit read before displaying a draft", async () => {
    const gate = Promise.withResolvers<RecordData | null>();
    const { session, store, leases, get, record } = fixture();
    get.mockReturnValueOnce(gate.promise);
    const loading = session.activate({
      ...request(),
      recordId: "1",
      view: "update",
    });
    record.label = "Latest before editing";
    leaseAt(leases).observer.onChange();
    gate.resolve({ id: "1", label: "Stale" });
    await loading;
    await flush();
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe(
      "Latest before editing"
    );
    expect(get).toHaveBeenCalledTimes(2);
    leaseAt(leases).observer.onChange();
    await flush();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("contains teardown failures without preventing adapter disposal or subsequent loading", async () => {
    const cleanup = vi.fn<() => void>(() => {
      throw new Error("Unsubscribe failed");
    });
    const { session, store } = fixture({ subscribe: () => cleanup });
    await session.activate(request());
    session.pause();
    expect(store.get(session.realtimeAtom)).toMatchObject({
      error: "Unsubscribe failed",
      status: "error",
    });
    expect(session.diagnostics().realtimeSubscriptions).toBe(0);
    await session.activate(request());
    expect(store.get(session.snapshotAtom).status).toBe("ready");
    session.dispose();
    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(session.diagnostics().disposed).toBeTruthy();
  });

  it("uses the normal validated and bounded loading path for realtime refreshes", async () => {
    let poisoned = false;
    const { session, store, leases } = fixture({
      list: () =>
        Promise.resolve({
          items: poisoned
            ? [
                { id: "1", label: "First" },
                { id: "1", label: "Duplicate" },
              ]
            : [{ id: "1", label: "Valid" }],
          total: 2,
        }),
    });
    await session.activate(request());
    poisoned = true;
    leaseAt(leases).observer.onChange();
    await flush();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      error: "Duplicate record ID for examples",
      items: [{ id: "1", label: "Valid" }],
      refreshing: false,
      status: "ready",
    });
    expect(session.diagnostics().cacheEntries).toBe(0);
  });
});
