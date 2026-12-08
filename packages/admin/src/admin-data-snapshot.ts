import type {
  AdminListQuery,
  AdminRecordEnvelope,
} from "./admin-data-adapter.js";
import type { AdminRecordReference } from "./admin-entity-model.js";

export interface AdminDataSnapshot {
  key: string;
  entity: string | null;
  status: "idle" | "loading" | "ready" | "error" | "disposed";
  /** Same-key reload retains rendered data; retained presence does not authorize a write. */
  refreshing?: boolean;
  /** Who started the active same-key reload; present only while refreshing. */
  reloadOrigin?: "background" | "explicit";
  /** A cheap staleness probe is verifying rendered data that stays fresh. */
  checking?: boolean;
  /** Last accepted page while another page of the same collection is requested. */
  retainedPage?: AdminDataSnapshot;
  items: readonly AdminRecordEnvelope[];
  references: readonly AdminRecordReference[];
  total: number;
  error: string | null;
  query: AdminListQuery;
}

/** One of the four specified loading states, or null when settled. */
export type AdminDataActivityPhase =
  | "initial"
  | "staleness-check"
  | "background-reload"
  | "explicit-load";

/**
 * Collapse a snapshot into exactly one loading phase. Retained pages mean an
 * explicit user navigation is replacing rendered data; same-key reloads are
 * distinguished by their origin; a check never blocks mutation freshness.
 */
export const adminDataActivityPhase = (
  snapshot: AdminDataSnapshot | null | undefined
): AdminDataActivityPhase | null => {
  if (!snapshot) {
    return null;
  }
  if (snapshot.status === "loading") {
    return snapshot.retainedPage ? "explicit-load" : "initial";
  }
  if (snapshot.refreshing) {
    return snapshot.reloadOrigin === "explicit"
      ? "explicit-load"
      : "background-reload";
  }
  return snapshot.checking ? "staleness-check" : null;
};

export const isAdminDataFresh = (
  snapshot: AdminDataSnapshot | null | undefined
): snapshot is AdminDataSnapshot & { status: "ready" } =>
  snapshot?.status === "ready" &&
  !snapshot.refreshing &&
  snapshot.error === null;

export const adminDataReadStatus = (
  snapshot: AdminDataSnapshot
): AdminDataSnapshot["status"] => {
  if (snapshot.refreshing) {
    return "loading";
  }
  return snapshot.error === null ? snapshot.status : "error";
};
