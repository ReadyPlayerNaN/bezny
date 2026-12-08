import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type {
  AdminAdapterRequest,
  AdminEntitySubscription,
  AdminStalenessCheck,
  AdminSubscriptionObserver,
} from "../src/admin-data-adapter.js";
import {
  adminDataActivityPhase,
  createAdminDataSession,
} from "../src/admin-data-session.js";
import type {
  AdminDataRequest,
  AdminDataSession,
  AdminDataSnapshot,
} from "../src/admin-data-session.js";
import { createAdminEntityRegistry } from "../src/admin-entity-model.js";

interface RecordData {
  id: string;
  label: string;
}
interface SubscriptionLease {
  observer: AdminSubscriptionObserver;
  request: AdminAdapterRequest;
}
const Screen = () => null;
const sessions: AdminDataSession[] = [];
const request = (entity = "examples", page = 1): AdminDataRequest => ({
  entity,
  query: { filters: {}, locale: "en", page, pageSize: 2 },
  view: "list",
});
const fixture = (options: { check?: AdminStalenessCheck | false } = {}) => {
  const record = { id: "1", label: "Original" };
  const leases: SubscriptionLease[] = [];
  const subscribe = vi.fn<AdminEntitySubscription>(
    (observer, subscriptionRequest) => {
      leases.push({ observer, request: subscriptionRequest });
      return vi.fn<() => void>();
    }
  );
  const list = vi.fn<() => Promise<{ items: RecordData[]; total: number }>>(
    () => Promise.resolve({ items: [record], total: 4 })
  );
  const check = options.check === false ? undefined : options.check;
  const definition = defineAdminEntity({
    adapter: {
      ...(check ? { check } : {}),
      get: () => Promise.resolve(record),
      list,
      subscribe,
    },
    key: "examples",
    label: "Examples",
    parseValues: String,
    reference: (value: RecordData) => value,
    screens: { list: Screen },
    singularLabel: "Example",
  });
  const store = createStore();
  const session = createAdminDataSession(
    createAdminEntityRegistry([definition]),
    store
  );
  sessions.push(session);
  return { check, leases, list, record, session, store };
};
const activeLease = (leases: SubscriptionLease[]) => {
  const [current] = leases;
  if (!current) {
    throw new Error("Missing subscription lease");
  }
  return current;
};
const flush = async () => {
  await vi.advanceTimersByTimeAsync(1);
};

describe("loading state phases", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    for (const session of sessions.splice(0)) {
      session.dispose();
    }
    vi.useRealTimers();
  });

  it("gives settled snapshots no activity phase", () => {
    const base: AdminDataSnapshot = {
      entity: "examples",
      error: null,
      items: [],
      key: "k",
      query: request().query,
      references: [],
      status: "ready",
      total: 0,
    };
    expect(adminDataActivityPhase(null)).toBeNull();
    expect(adminDataActivityPhase({ ...base, status: "idle" })).toBeNull();
    expect(
      adminDataActivityPhase({ ...base, error: "Broken", status: "error" })
    ).toBeNull();
    expect(adminDataActivityPhase({ ...base, status: "disposed" })).toBeNull();
  });

  it("maps loading snapshots onto initial or explicit retained loads", () => {
    const base = {
      entity: "examples",
      error: null,
      items: [],
      key: "k",
      query: request().query,
      references: [],
      total: 0,
    };
    expect(adminDataActivityPhase({ ...base, status: "loading" })).toBe(
      "initial"
    );
    expect(
      adminDataActivityPhase({
        ...base,
        items: [{ data: null, id: "1", label: "Kept" }],
        query: { ...base.query, page: 2 },
        references: [{ id: "1", label: "Kept" }],
        retainedPage: {
          ...base,
          items: [],
          references: [],
          status: "ready",
          total: 1,
        },
        status: "loading",
        total: 1,
      })
    ).toBe("explicit-load");
  });

  it("maps retained-content phases onto check and reload origins", () => {
    const base: AdminDataSnapshot = {
      entity: "examples",
      error: null,
      items: [],
      key: "k",
      query: request().query,
      references: [],
      status: "ready",
      total: 1,
    };
    expect(adminDataActivityPhase({ ...base, checking: true })).toBe(
      "staleness-check"
    );
    expect(
      adminDataActivityPhase({
        ...base,
        refreshing: true,
        reloadOrigin: "background",
      })
    ).toBe("background-reload");
    expect(
      adminDataActivityPhase({
        ...base,
        refreshing: true,
        reloadOrigin: "explicit",
      })
    ).toBe("explicit-load");
    expect(adminDataActivityPhase({ ...base, refreshing: true })).toBe(
      "background-reload"
    );
  });

  it("presents initial loading, then an explicit origin for session.refresh()", async () => {
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { list, session, store } = fixture();
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [{ id: "1", label: "Original" }], total: 1 })
        : reloadGate.promise;
    });
    const activation = session.activate(request());
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBe(
      "initial"
    );
    await activation;
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBeNull();
    const revalidation = session.refresh();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      refreshing: true,
      reloadOrigin: "explicit",
    });
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBe(
      "explicit-load"
    );
    reloadGate.resolve({ items: [{ id: "1", label: "Original" }], total: 1 });
    await revalidation;
    const settled = store.get(session.snapshotAtom);
    expect({
      ...settled,
      phase: adminDataActivityPhase(settled),
      refreshing: Boolean(settled.refreshing),
    }).toMatchObject({ phase: null, refreshing: false });
  });

  it("keeps the previous page rendered as an explicit load during navigation", async () => {
    const { session, store } = fixture();
    await session.activate(request());
    const navigation = session.activate(request("examples", 2));
    const snapshot = store.get(session.snapshotAtom);
    expect(snapshot.status).toBe("loading");
    expect(snapshot.retainedPage?.status).toBe("ready");
    expect(adminDataActivityPhase(snapshot)).toBe("explicit-load");
    await navigation;
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBeNull();
  });

  it("marks realtime re-reads without a probe as background reloads", async () => {
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { leases, list, session, store } = fixture({ check: false });
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [{ id: "1", label: "Original" }], total: 1 })
        : reloadGate.promise;
    });
    await session.activate(request());
    activeLease(leases).observer.onChange();
    await flush();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      checking: false,
      refreshing: true,
      reloadOrigin: "background",
    });
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBe(
      "background-reload"
    );
    reloadGate.resolve({ items: [{ id: "1", label: "Updated" }], total: 1 });
    await flush();
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Updated");
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBeNull();
  });

  it("checks staleness first and keeps everything when data is fresh", async () => {
    const probe = vi.fn<AdminStalenessCheck>(() => Promise.resolve(false));
    const { leases, list, session, store } = fixture({ check: probe });
    await session.activate(request());
    activeLease(leases).observer.onChange();
    await flush();
    expect(probe).toHaveBeenCalledOnce();
    expect(probe.mock.calls[0]?.[0].locale).toBe("en");
    expect(probe.mock.calls[0]?.[0].signal).toBeInstanceOf(AbortSignal);
    expect(list).toHaveBeenCalledOnce();
    const snapshot = store.get(session.snapshotAtom);
    expect({
      ...snapshot,
      phase: adminDataActivityPhase(snapshot),
      refreshing: Boolean(snapshot.refreshing),
    }).toMatchObject({
      checking: false,
      phase: null,
      refreshing: false,
      status: "ready",
    });
  });

  it("preserves cached pages when a check reports fresh data", async () => {
    const { leases, list, session, store } = fixture({
      check: () => Promise.resolve(false),
    });
    await session.activate(request());
    activeLease(leases).observer.onChange();
    await flush();
    await session.activate(request("examples", 2));
    expect(list).toHaveBeenCalledTimes(2);
    await session.activate(request());
    expect(list).toHaveBeenCalledTimes(2);
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Original");
  });

  it("announces the check phase and escalates stale data to a background reload", async () => {
    const probeGate = Promise.withResolvers<boolean>();
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { leases, list, session, store } = fixture({
      check: () => probeGate.promise,
    });
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [{ id: "1", label: "Original" }], total: 1 })
        : reloadGate.promise;
    });
    await session.activate(request());
    activeLease(leases).observer.onChange();
    await flush();
    const checking = store.get(session.snapshotAtom);
    expect(checking).toMatchObject({ checking: true, status: "ready" });
    expect(adminDataActivityPhase(checking)).toBe("staleness-check");
    probeGate.resolve(true);
    await flush();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      checking: false,
      refreshing: true,
      reloadOrigin: "background",
    });
    reloadGate.resolve({ items: [{ id: "1", label: "Reloaded" }], total: 1 });
    await flush();
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Reloaded");
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBeNull();
  });

  it("escalates a failed probe to a full reload instead of failing the lease", async () => {
    const { leases, list, session, store } = fixture({
      check: () => Promise.reject(new Error("Probe transport failed")),
    });
    await session.activate(request());
    activeLease(leases).observer.onChange();
    await flush();
    expect(list).toHaveBeenCalledTimes(2);
    expect(store.get(session.snapshotAtom).items[0]?.label).toBe("Original");
    expect(store.get(session.realtimeAtom)).toMatchObject({
      error: null,
      status: "active",
    });
  });

  it("marks post-mutation refreshes as background reloads", async () => {
    const createGate = Promise.withResolvers<RecordData>();
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const definition = defineAdminEntity({
      adapter: {
        create: () => createGate.promise,
        get: () => Promise.resolve({ id: "1", label: "Original" }),
        list: vi.fn<() => Promise<{ items: RecordData[]; total: number }>>(
          () => {
            reads += 1;
            return reads === 1
              ? Promise.resolve({
                  items: [{ id: "1", label: "Original" }],
                  total: 1,
                })
              : reloadGate.promise;
          }
        ),
      },
      key: "examples",
      label: "Examples",
      parseValues: String,
      reference: (value: RecordData) => value,
      screens: { list: Screen },
      singularLabel: "Example",
    });
    const store = createStore();
    const session = createAdminDataSession(
      createAdminEntityRegistry([definition]),
      store
    );
    sessions.push(session);
    await session.activate(request());
    const creation = session.create("examples", "Created");
    await flush();
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBeNull();
    createGate.resolve({ id: "new", label: "Created" });
    await flush();
    expect(store.get(session.snapshotAtom)).toMatchObject({
      refreshing: true,
      reloadOrigin: "background",
    });
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBe(
      "background-reload"
    );
    reloadGate.resolve({ items: [{ id: "1", label: "Original" }], total: 2 });
    await creation;
    await flush();
    expect(adminDataActivityPhase(store.get(session.snapshotAtom))).toBeNull();
  });
});
