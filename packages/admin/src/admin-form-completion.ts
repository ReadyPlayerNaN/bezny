import { useStore } from "jotai";
import { useCallback, useLayoutEffect, useState } from "react";
import type { UseFormReturn } from "react-hook-form";

import { isAdminDataFresh } from "./admin-data-snapshot.js";
import { useAdminEntityNavigate } from "./admin-entity-commands.js";
import {
  useAdminDataSession,
  useAdminEntityContext,
} from "./admin-entity-context.js";
import { readAdminFormValues } from "./admin-entity-fields.js";
import type {
  AdminEntityForm,
  AdminFormValues,
} from "./admin-entity-fields.js";
import { useAdminFormNavigationLifetime } from "./admin-form-lifetime.js";

type SavedResult = { id: string } | undefined;

/** Acknowledgement survives read/navigation failure; completion never replays a write. */
export const useAdminFormCompletion = (
  form: UseFormReturn<AdminFormValues>,
  configured: AdminEntityForm | undefined,
  isAlive: () => boolean
) => {
  const { entity, data, recordId } = useAdminEntityContext();
  // The starting edit origin changes only after an acknowledged own save.
  const [initialRecord, setInitialRecord] = useState(
    () => data?.items.find((item) => item.id === recordId)?.data
  );
  const session = useAdminDataSession();
  const store = useStore();
  const navigate = useAdminEntityNavigate();
  const isNavigationAlive = useAdminFormNavigationLifetime();
  const [acknowledged, setAcknowledged] = useState<{
    result: SavedResult;
  } | null>(null);
  const [failed, setFailed] = useState(false);
  const readCurrent = useCallback(() => {
    const current = store.get(session.snapshotAtom);
    return (isNavigationAlive?.() ?? isAlive()) &&
      current.entity === entity?.key &&
      current.key === data?.key
      ? current
      : null;
  }, [data?.key, entity, isAlive, isNavigationAlive, session, store]);
  const finish = useCallback(
    async (result: SavedResult) => {
      const destinationId = result?.id ?? recordId;
      const current = readCurrent();
      if (!entity || !destinationId || !current) {
        return;
      }
      if (configured?.afterSave === "stay") {
        const canonical = isAdminDataFresh(current)
          ? current.items.find((item) => item.id === recordId)
          : undefined;
        if (isAlive() && canonical) {
          form.reset(readAdminFormValues(configured, canonical.data));
          setInitialRecord(() => canonical.data);
          setAcknowledged(null);
        }
        return;
      }
      setFailed(false);
      try {
        await navigate(
          configured?.afterSave !== "list" && entity.screens.detail
            ? { entity: entity.key, recordId: destinationId, view: "detail" }
            : { entity: entity.key, view: "list" }
        );
        if (isAlive()) {
          setAcknowledged(null);
        }
      } catch {
        if (isAlive()) {
          setFailed(true);
        }
      }
    },
    [
      configured,
      entity,
      form,
      isAlive,
      navigate,
      recordId,
      readCurrent,
      setInitialRecord,
    ]
  );
  // Synchronize the external session and RHF before exposing a recovered editor.
  useLayoutEffect(() => {
    if (!acknowledged || configured?.afterSave !== "stay") {
      return;
    }
    const completeRead = () => {
      if (isAdminDataFresh(store.get(session.snapshotAtom))) {
        void finish(acknowledged.result);
      }
    };
    const unsubscribe = store.sub(session.snapshotAtom, completeRead);
    // Reconcile reads that settled between acknowledgement and subscription.
    completeRead();
    return unsubscribe;
  }, [acknowledged, configured, finish, session, store]);
  const completeSave = useCallback(
    async (result: SavedResult) => {
      if (isAlive()) {
        setAcknowledged({ result });
      }
      await finish(result);
    },
    [finish, isAlive]
  );
  const retryCompletion = useCallback(async () => {
    if (acknowledged) {
      await finish(acknowledged.result);
    }
  }, [acknowledged, finish]);
  return {
    completeSave,
    failed,
    initialRecord,
    pendingCompletion: acknowledged !== null,
    retryCompletion,
  };
};
