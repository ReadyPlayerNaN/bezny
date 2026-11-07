import { useStore } from "jotai";
import { useCallback, useLayoutEffect, useRef } from "react";

import { adminActionRequestAtom } from "./admin-action-request.js";
import type { AdminActionRequest } from "./admin-action-request.js";
import { useAdminDataSession } from "./admin-entity-context.js";

interface FocusLease {
  request: AdminActionRequest;
  valid: boolean;
}
const isCurrentFocusRequest = (request: AdminActionRequest) => {
  const snapshot = request.scope.store.get(request.scope.session.snapshotAtom);
  return (
    snapshot.key === request.key &&
    snapshot.status !== "idle" &&
    snapshot.status !== "disposed"
  );
};

/** A read may replace DOM nodes; a session transition must revoke old focus. */
export const useAdminActionReturnFocus = (
  request: AdminActionRequest | null
) => {
  const store = useStore();
  const session = useAdminDataSession();
  const lease = useRef<FocusLease | null>(null);
  useLayoutEffect(() => {
    // Observe through Radix's deferred close, even after the request becomes null.
    const unsubscribe = store.sub(session.snapshotAtom, () => {
      const { current } = lease;
      if (current && !isCurrentFocusRequest(current.request)) {
        current.valid = false;
      }
    });
    return () => {
      unsubscribe();
      lease.current = null;
    };
  }, [session, store]);
  useLayoutEffect(() => {
    if (request) {
      lease.current = {
        request,
        valid:
          request.scope.store.get(adminActionRequestAtom) === request &&
          isCurrentFocusRequest(request),
      };
    }
  }, [request]);

  return useCallback((event: Event) => {
    const { current } = lease;
    if (current?.request.scope.store.get(adminActionRequestAtom)) {
      // A new dialog can open before the preceding close-auto-focus event fires.
      event.preventDefault();
      return;
    }
    lease.current = null;
    if (!current?.valid || !isCurrentFocusRequest(current.request)) {
      event.preventDefault();
      return;
    }
    let target = current.request.returnFocus;
    if (typeof target === "function") {
      event.preventDefault();
      target = target();
    }
    if (target?.isConnected) {
      event.preventDefault();
      target.focus();
    }
  }, []);
};
