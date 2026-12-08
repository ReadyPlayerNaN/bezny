import type { AdminSubscriptionFailureOptions } from "./admin-data-adapter.js";
import type { AdminEntity } from "./admin-entity-model.js";

export interface AdminRealtimeSnapshot {
  entity: string | null;
  status: "inactive" | "active" | "error";
  error: string | null;
}
interface SubscriptionLease {
  entity: AdminEntity;
  locale: string;
  controller: AbortController;
  unsubscribe?: () => void;
  timer?: ReturnType<typeof setTimeout>;
  dirty: boolean;
  checking: boolean;
  refreshing: boolean;
  failed: boolean;
  /** Frozen at lease creation: whether this entity's adapter can probe. */
  probe: boolean;
  dataFailure?: { error: unknown };
}
interface RealtimeSessionCallbacks {
  invalidate: (entity: string) => void;
  refresh: () => Promise<void>;
  isReading: () => boolean;
  canRefresh: () => boolean;
  publish: (snapshot: AdminRealtimeSnapshot) => void;
  unavailable: (entity: string, error: unknown) => void;
  /** Whether the active entity's adapter provides a staleness probe. */
  supportsCheck: () => boolean;
  /** Probe the active entity; resolve true when data may have changed. */
  check: (signal: AbortSignal) => Promise<boolean>;
  /** Publish the check phase for the active request's rendered data. */
  setChecking: (checking: boolean) => void;
}

/** One active entity/locale lease; notifications never retain backend payloads. */
export const createAdminRealtimeSubscription = (
  callbacks: RealtimeSessionCallbacks
) => {
  let current: SubscriptionLease | null = null;
  let revision = 0;
  const publishError = (entity: string, error: unknown) =>
    callbacks.publish({
      entity,
      error:
        error instanceof Error
          ? error.message
          : "Realtime subscription failed.",
      status: "error",
    });
  const detachTransport = (lease: SubscriptionLease) => {
    lease.failed = true;
    const errors: unknown[] = [];
    const { unsubscribe } = lease;
    delete lease.unsubscribe;
    for (const cleanup of [() => lease.controller.abort(), unsubscribe]) {
      try {
        cleanup?.();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length && (current === null || current === lease)) {
      publishError(lease.entity.key, errors[0]);
    }
  };
  const release = (lease: SubscriptionLease) => {
    if (current === lease) {
      current = null;
    }
    clearTimeout(lease.timer);
    lease.dirty = false;
    detachTransport(lease);
  };
  const fail = (
    lease: SubscriptionLease,
    error: unknown,
    options?: AdminSubscriptionFailureOptions
  ) => {
    if (current !== lease || lease.failed) {
      return;
    }
    callbacks.invalidate(lease.entity.key);
    if (options?.dataUnavailable) {
      lease.dataFailure = { error };
      lease.failed = true;
      clearTimeout(lease.timer);
      delete lease.timer;
      lease.dirty = false;
      callbacks.unavailable(lease.entity.key, error);
      if (current !== lease) {
        return;
      }
    }
    detachTransport(lease);
    if (current === lease) {
      publishError(lease.entity.key, error);
    }
  };
  const reload = async (lease: SubscriptionLease) => {
    lease.refreshing = true;
    try {
      await callbacks.refresh();
    } catch (error) {
      fail(lease, error);
    } finally {
      lease.refreshing = false;
      // oxlint-disable-next-line no-use-before-define -- Reload and verification schedules are mutually recursive by design.
      schedule(lease);
    }
  };

  /** Verify staleness cheaply; a fresh answer spares cache and reload. */
  const verify = async (lease: SubscriptionLease) => {
    lease.checking = true;
    callbacks.setChecking(true);
    let stale = true;
    try {
      stale = await callbacks.check(lease.controller.signal);
    } catch {
      // An unusable probe must never block updates: verify with a full reload.
      stale = true;
    } finally {
      lease.checking = false;
      callbacks.setChecking(false);
    }
    if (
      current !== lease ||
      !stale ||
      callbacks.isReading() ||
      !callbacks.canRefresh()
    ) {
      return;
    }
    callbacks.invalidate(lease.entity.key);
    await reload(lease);
  };

  const schedule = (lease: SubscriptionLease) => {
    if (
      current !== lease ||
      !lease.dirty ||
      lease.timer !== undefined ||
      lease.checking ||
      lease.refreshing ||
      callbacks.isReading() ||
      !callbacks.canRefresh()
    ) {
      return;
    }
    lease.timer = setTimeout(async () => {
      delete lease.timer;
      if (
        current !== lease ||
        callbacks.isReading() ||
        !callbacks.canRefresh()
      ) {
        return;
      }
      lease.dirty = false;
      if (!lease.probe) {
        await reload(lease);
        return;
      }
      await verify(lease);
    }, 0);
  };
  const stop = () => {
    const lease = current;
    current = null;
    callbacks.publish({ entity: null, error: null, status: "inactive" });
    if (lease) {
      release(lease);
    }
  };
  const activate = (entity: AdminEntity | undefined, locale: string) => {
    if (current?.entity === entity && current?.locale === locale) {
      return;
    }
    stop();
    if (!entity?.adapter.subscribe) {
      return;
    }
    const lease: SubscriptionLease = {
      checking: false,
      controller: new AbortController(),
      dirty: false,
      entity,
      failed: false,
      locale,
      probe: callbacks.supportsCheck(),
      refreshing: false,
    };
    current = lease;
    callbacks.invalidate(entity.key);
    callbacks.publish({ entity: entity.key, error: null, status: "active" });
    if (current !== lease) {
      return;
    }
    try {
      const unsubscribe = entity.adapter.subscribe(
        {
          onChange: () => {
            if (current !== lease || lease.failed) {
              return;
            }
            revision += 1;
            lease.dirty = true;
            // Without a probe, the notification itself is the staleness signal.
            if (!lease.probe) {
              callbacks.invalidate(entity.key);
            }
            schedule(lease);
          },
          onError: (error, options) => fail(lease, error, options),
        },
        { locale, signal: lease.controller.signal }
      );
      if (typeof unsubscribe !== "function") {
        throw new TypeError(
          "A realtime subscription must return an unsubscribe function."
        );
      }
      // onError may run synchronously during setup; still release the returned lease.
      if (current === lease && !lease.failed) {
        lease.unsubscribe = unsubscribe;
      } else {
        unsubscribe();
      }
    } catch (error) {
      fail(lease, error);
    }
  };
  return {
    activate,
    dataFailure: () => current?.dataFailure ?? null,
    diagnostics: () => ({
      realtimeCheckRunning: current?.checking === true,
      realtimeRefreshScheduled: current?.timer !== undefined,
      realtimeSubscriptions: Number(current !== null && !current.failed),
    }),
    reading: () => {
      if (current) {
        current.dirty = false;
        clearTimeout(current.timer);
        delete current.timer;
      }
    },
    retry: () => {
      if (current?.failed) {
        stop();
      }
    },
    revision: () => revision,
    settled: () => {
      if (current) {
        schedule(current);
      }
    },
    stop,
  };
};
