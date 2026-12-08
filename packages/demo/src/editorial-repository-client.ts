import type { AdminDataAdapter } from "@bezny/admin/adapters";

import type { EditorialBackendClient } from "./editorial-backend-client.js";
import type {
  EditorialNotice,
  EditorialRecord,
  EditorialValues,
} from "./editorial-records.js";

/** RHF/admin-facing adapters hold no datasets; the worker owns all CRUD operations. */
export const createEditorialRepositoryClient = (
  backend: EditorialBackendClient,
  notify: (notice: EditorialNotice) => void
) => {
  // Revisions observed after each delivered read keep the staleness probe
  // honest: a "fresh" answer spares the session's cache and reload.
  const deliveredRevisions = new Map<string, number>();
  const observeDelivery = async (entity: string, signal: AbortSignal) => {
    deliveredRevisions.set(
      entity,
      await backend.request("revision", { entity }, signal)
    );
  };
  const adapter = (
    entity: string
  ): AdminDataAdapter<EditorialRecord, EditorialValues> => ({
    check: async ({ signal }) => {
      const current = await backend.request("revision", { entity }, signal);
      return current !== (deliveredRevisions.get(entity) ?? current + 1);
    },
    create: async (values, { signal }) => {
      const record = await backend.request(
        "create",
        { entity, values },
        signal
      );
      notify({ count: 1, entity, key: "created" });
      return record;
    },
    get: async (id, { signal, locale = "en" }) => {
      const record = await backend.request(
        "get",
        { entity, id, locale },
        signal
      );
      await observeDelivery(entity, signal);
      return record;
    },
    list: async (query, { signal }) => {
      const result = await backend.request("list", { entity, query }, signal);
      await observeDelivery(entity, signal);
      return result;
    },
    remove: async (ids, { signal }) => {
      await backend.request("remove", { entity, ids }, signal);
      notify({ count: ids.length, entity, key: "deleted" });
    },
    subscribe: (observer, { signal }) => {
      if (signal.aborted) {
        return () => {
          /* Already aborted; no subscription was created. */
        };
      }
      const unsubscribe = backend.subscribe((event) => {
        if (event.type === "changed" && event.entity === entity) {
          observer.onChange();
        }
      });
      const unsubscribeError = backend.onError(observer.onError);
      const cleanup = () => {
        unsubscribe();
        unsubscribeError();
        signal.removeEventListener("abort", cleanup);
      };
      signal.addEventListener("abort", cleanup, { once: true });
      return cleanup;
    },
    update: async (id, values, { signal }) => {
      const record = await backend.request(
        "update",
        { entity, id, values },
        signal
      );
      notify({ count: 1, entity, key: "updated" });
      return record;
    },
  });
  return { adapter };
};
export type EditorialRepositoryClient = ReturnType<
  typeof createEditorialRepositoryClient
>;
