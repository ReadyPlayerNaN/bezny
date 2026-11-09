import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

import type { AdminDataSession } from "./admin-data-session.js";

interface RowOrigin {
  id: string;
  resolve: () => HTMLElement | null;
}
const openMenus = new WeakMap<AdminDataSession, Set<RowOrigin>>();
const setMenuOpen = (
  session: AdminDataSession,
  origin: RowOrigin,
  open: boolean
) => {
  if (open) {
    const menus = openMenus.get(session) ?? new Set<RowOrigin>();
    menus.add(origin);
    openMenus.set(session, menus);
  } else {
    const menus = openMenus.get(session);
    menus?.delete(origin);
    if (menus?.size === 0) {
      openMenus.delete(session);
    }
  }
};
const createRowOrigins = (session: AdminDataSession) => {
  const rows = new Map<string, Set<HTMLElement>>();
  const ambiguous = new Set<string>();
  return {
    register: (id: string, element: HTMLElement) => {
      const elements = rows.get(id) ?? new Set<HTMLElement>();
      elements.add(element);
      rows.set(id, elements);
      if (elements.size > 1) {
        ambiguous.add(id);
      }
      return () => {
        elements.delete(element);
        if (elements.size === 0 && rows.get(id) === elements) {
          rows.delete(id);
        }
      };
    },
    resolve: (id: string) =>
      ambiguous.has(id) ? null : (rows.get(id)?.values().next().value ?? null),
    session,
  };
};
const RowOriginsContext = createContext<ReturnType<
  typeof createRowOrigins
> | null>(null);

/** The keyed screen survives ready-content replacement, but not route/lifetime changes. */
export const AdminNativeRowOrigins = ({
  children,
  session,
}: {
  children: ReactNode;
  session: AdminDataSession;
}) => {
  const registry = useMemo(() => createRowOrigins(session), [session]);
  return (
    <RowOriginsContext.Provider value={registry}>
      {children}
    </RowOriginsContext.Provider>
  );
};

interface Binding {
  ref: (element: HTMLFieldSetElement | null) => (() => void) | undefined;
  onContextMenuOpenChange: (open: boolean) => void;
}
/** Imperative ref leases, separate from React's rendered state. */
const createRowBindings = (
  registry: ReturnType<typeof createRowOrigins> | null
) => {
  const bindings = new Map<string, Binding>();
  return (id: string): Binding | undefined => {
    if (!registry) {
      return undefined;
    }
    const existing = bindings.get(id);
    if (existing) {
      return existing;
    }
    const mounted = new Set<HTMLElement>();
    const origin = { id, resolve: () => registry.resolve(id) };
    const binding: Binding = {
      onContextMenuOpenChange: (open) =>
        setMenuOpen(registry.session, origin, open && mounted.size > 0),
      ref: (element) => {
        if (!element) {
          return;
        }
        mounted.add(element);
        const release = registry.register(id, element);
        return () => {
          release();
          mounted.delete(element);
          if (mounted.size === 0) {
            setMenuOpen(registry.session, origin, false);
            if (bindings.get(id) === binding) {
              bindings.delete(id);
            }
          }
        };
      },
    };
    bindings.set(id, binding);
    return binding;
  };
};

/** Stable callbacks per mounted row, with no retained records or detached DOM nodes. */
export const useAdminNativeRowOrigins = () => {
  const registry = useContext(RowOriginsContext);
  return useMemo(() => createRowBindings(registry), [registry]);
};

export const readAdminNativeRowOrigin = (
  session: AdminDataSession,
  ids: readonly string[]
) => {
  const menus = openMenus.get(session);
  if (!menus?.size) {
    return;
  }
  const origin = menus.values().next().value;
  // Never substitute the first selected ID or an origin belonging to another target.
  return menus.size === 1 && origin && ids.includes(origin.id)
    ? origin.resolve
    : () => null;
};
