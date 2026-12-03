import { createContext, useContext } from "react";

import type {
  AdminEntityLocation,
  AdminEntityView,
} from "./admin-entity-model.js";
import { adminEntityPaths } from "./admin-entity-paths.js";

interface AdminRouteTarget {
  /** TanStack's full route ID, including pathless layout IDs. */
  id: string;
  /** Navigation pattern, without pathless layout IDs. */
  path: string;
  /** Optional path parameter that partitions entity data and command identities. */
  scopeParam?: string;
}
export interface AdminRouteVariant extends AdminRouteTarget {
  entities: readonly string[];
}
export interface AdminRouteBinding extends AdminRouteTarget {
  /** Alternate targets for explicitly registered entity keys in the same router. */
  variants?: readonly AdminRouteVariant[];
}
export type AdminRouteBindings = Readonly<
  Record<AdminEntityView, AdminRouteBinding>
>;
export const defaultAdminRouteBindings: AdminRouteBindings = {
  create: { id: adminEntityPaths.create, path: adminEntityPaths.create },
  detail: { id: adminEntityPaths.detail, path: adminEntityPaths.detail },
  list: { id: adminEntityPaths.list, path: adminEntityPaths.list },
  update: { id: adminEntityPaths.update, path: adminEntityPaths.update },
};
export const AdminRouteBindingsContext = createContext(
  defaultAdminRouteBindings
);
export const useAdminRouteBindings = () =>
  useContext(AdminRouteBindingsContext);

export const adminRouteTarget = (
  bindings: AdminRouteBindings,
  view: AdminEntityView,
  entity: string
): AdminRouteTarget => {
  const binding = bindings[view];
  return (
    binding.variants?.find((target) => target.entities.includes(entity)) ??
    binding
  );
};

export const adminRouteLocation = (
  bindings: AdminRouteBindings,
  match:
    | { routeId: string; params: Readonly<Record<string, unknown>> }
    | undefined
): AdminEntityLocation | null => {
  if (!match || typeof match.params.entity !== "string") {
    return null;
  }
  const { entity } = match.params;
  for (const view of ["list", "create", "detail", "update"] as const) {
    const target = adminRouteTarget(bindings, view, entity);
    if (target.id !== match.routeId) {
      continue;
    }
    const value = target.scopeParam
      ? match.params[target.scopeParam]
      : undefined;
    if (target.scopeParam && (typeof value !== "string" || !value)) {
      return null;
    }
    const scope = typeof value === "string" ? { routeScope: value } : {};
    if (view === "list" || view === "create") {
      return { entity, view, ...scope };
    }
    if (typeof match.params.recordId === "string") {
      return { entity, recordId: match.params.recordId, view, ...scope };
    }
  }
  return null;
};
