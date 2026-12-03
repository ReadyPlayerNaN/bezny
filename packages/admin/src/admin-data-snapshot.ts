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
  /** Last accepted page while another page of the same collection is requested. */
  retainedPage?: AdminDataSnapshot;
  items: readonly AdminRecordEnvelope[];
  references: readonly AdminRecordReference[];
  total: number;
  error: string | null;
  query: AdminListQuery;
}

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
