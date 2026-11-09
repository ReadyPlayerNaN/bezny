import { createContext, useCallback, useContext, useMemo, useRef } from "react";
import type { ReactNode } from "react";

import type { AdminDataSession } from "./admin-data-session.js";
import { AdminNativeRowOrigins } from "./admin-native-row-origin.js";

// Exact framework-owned nodes only. Entries disappear when their refs detach.
const nativeOrigins = new WeakMap<
  HTMLElement,
  { session: AdminDataSession; resolve: () => HTMLElement | null }
>();
const createNativeActionOrigin = (session: AdminDataSession) => {
  const triggers = new Set<HTMLElement>();
  let ambiguous = false;
  const resolve = () =>
    ambiguous ? null : (triggers.values().next().value ?? null);
  return (element: HTMLElement) => {
    triggers.add(element);
    // A custom composition with duplicate native menus must never guess an origin.
    ambiguous ||= triggers.size > 1;
    nativeOrigins.set(element, { resolve, session });
    return () => {
      triggers.delete(element);
      nativeOrigins.delete(element);
    };
  };
};
const NativeActionOriginContext = createContext<ReturnType<
  typeof createNativeActionOrigin
> | null>(null);

/** Lives with the keyed entity screen, not its replaceable ready content. */
export const AdminNativeActionOrigin = ({
  children,
  session,
}: {
  children: ReactNode;
  session: AdminDataSession;
}) => {
  const register = useMemo(() => createNativeActionOrigin(session), [session]);
  return (
    <NativeActionOriginContext.Provider value={register}>
      <AdminNativeRowOrigins session={session}>
        {children}
      </AdminNativeRowOrigins>
    </NativeActionOriginContext.Provider>
  );
};
export const useAdminNativeActionTrigger = () => {
  const register = useContext(NativeActionOriginContext);
  const release = useRef<(() => void) | null>(null);
  return useCallback(
    (element: HTMLElement | null) => {
      release.current?.();
      release.current = element && register ? register(element) : null;
    },
    [register]
  );
};
export const readAdminNativeActionOrigin = (
  element: HTMLElement,
  session: AdminDataSession
) => {
  const origin = nativeOrigins.get(element);
  return origin?.session === session ? origin.resolve : undefined;
};
