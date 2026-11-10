import { useStore } from "jotai";
import { useCallback } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { UseFormReturn } from "react-hook-form";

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

/** Native post-write policy; never reads through an adapter or replays a write. */
export const useAdminFormCompletion = (
  form: UseFormReturn<AdminFormValues>,
  configured: AdminEntityForm | undefined,
  setInitialRecord: Dispatch<SetStateAction<unknown>>,
  isAlive: () => boolean
) => {
  const { entity, data, recordId } = useAdminEntityContext();
  const session = useAdminDataSession();
  const store = useStore();
  const navigate = useAdminEntityNavigate();
  const isNavigationAlive = useAdminFormNavigationLifetime();
  return useCallback(
    async (result: { id: string } | undefined) => {
      const destinationId = result?.id ?? recordId;
      const current = store.get(session.snapshotAtom);
      if (
        !entity ||
        !destinationId ||
        !(isNavigationAlive?.() ?? isAlive()) ||
        current.entity !== entity.key ||
        current.key !== data?.key
      ) {
        return;
      }
      if (configured?.afterSave === "stay") {
        const canonical =
          current.status === "ready"
            ? current.items.find((item) => item.id === recordId)
            : undefined;
        if (isAlive() && canonical) {
          form.reset(readAdminFormValues(configured, canonical.data));
          setInitialRecord(() => canonical.data);
        }
        return;
      }
      await navigate(
        configured?.afterSave !== "list" && entity.screens.detail
          ? { entity: entity.key, recordId: destinationId, view: "detail" }
          : { entity: entity.key, view: "list" }
      );
    },
    [
      configured,
      data,
      entity,
      form,
      isAlive,
      isNavigationAlive,
      navigate,
      recordId,
      session,
      setInitialRecord,
      store,
    ]
  );
};
