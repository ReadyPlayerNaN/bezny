import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Button,
} from "@bezny/base";
import { atom, useAtom, useAtomValue, useStore } from "jotai";
import type { Getter, PrimitiveAtom } from "jotai";
import { useEffect, useState, useRef, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { isAdminDataFresh } from "./admin-data-session.js";
import { useAdminEntityNavigate } from "./admin-entity-commands.js";
import {
  useAdminEntityContext,
  useAdminDataSession,
} from "./admin-entity-context.js";
import { adminSelectionAtom } from "./admin-entity-model.js";
import type { AdminActionScope } from "./admin-entity-model.js";
import { useAdminFormTransition } from "./admin-form-transition.js";
import type { AdminFormTransition } from "./admin-form-transition.js";

interface AdminDeletionRequest {
  scope: AdminActionScope;
  returnFocus: HTMLElement | null;
  target: "record" | "selection";
  key: string;
  transition: PrimitiveAtom<AdminFormTransition | null>;
}
export const adminDeletionRequestAtom = atom<AdminDeletionRequest | null>(null);
const deletionAvailable = (
  request: AdminDeletionRequest,
  get: Getter
): boolean => {
  const { scope } = request;
  const snapshot = get(scope.session.snapshotAtom);
  if (
    snapshot.key !== request.key ||
    snapshot.entity !== scope.entity.key ||
    !isAdminDataFresh(snapshot) ||
    scope.ids.length === 0
  ) {
    return false;
  }
  const available = new Set(snapshot.items.map(({ id }) => id));
  const selection = get(adminSelectionAtom);
  const targets = new Set(scope.ids);
  return (
    scope.ids.every((id) => available.has(id)) &&
    (request.target !== "selection" ||
      (selection?.entity === scope.entity.key &&
        selection.ids.length === scope.ids.length &&
        selection.ids.every((id) => targets.has(id))))
  );
};
export const AdminDeleteDialog = () => {
  const [request, setRequest] = useAtom(adminDeletionRequestAtom);
  const context = useAdminEntityContext();
  const session = useAdminDataSession();
  const navigate = useAdminEntityNavigate();
  const store = useStore();
  const { t, i18n } = useTranslation("beznyAdmin");
  const { phase, run, isIdle } = useAdminFormTransition(request?.transition);
  const busy = phase !== null;
  const available = useAtomValue(
    useMemo(
      () => atom((get) => !!request && deletionAvailable(request, get)),
      [request]
    )
  );
  const snapshot = useAtomValue(session.snapshotAtom);
  useEffect(() => {
    if (request && request.key !== snapshot.key) {
      setRequest(null);
    }
  }, [request, setRequest, snapshot.key]);
  const [failureRequest, setFailureRequest] = useState<typeof request>(null);
  const focusTarget = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (request) {
      focusTarget.current = request.returnFocus;
    }
  }, [request]);
  useEffect(() => () => setRequest(null), [setRequest]);
  const confirm = () =>
    run("submit", async () => {
      if (!request || request.scope.entity.key !== context.entity?.key) {
        return;
      }
      const { scope } = request;
      if (!deletionAvailable(request, store.get)) {
        setRequest(null);
        return;
      }
      setFailureRequest(null);
      try {
        await session.remove(scope.entity.key, scope.ids);
        if (store.get(adminDeletionRequestAtom) !== request) {
          return;
        }
        store.set(adminSelectionAtom, null);
        setRequest(null);
        await navigate({ entity: scope.entity.key, view: "list" });
      } catch {
        if (store.get(adminDeletionRequestAtom) === request) {
          setFailureRequest(request);
        }
      }
    });
  return (
    <AlertDialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open && isIdle()) {
          setRequest(null);
          setFailureRequest(null);
        }
      }}
    >
      <AlertDialogContent
        dir={i18n.dir()}
        onEscapeKeyDown={(event) => {
          if (busy) {
            event.preventDefault();
          }
        }}
        onCloseAutoFocus={(event) => {
          const target = focusTarget.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <AlertDialogTitle>
          {t("defaults.deleteTitle", { defaultValue: "Delete records?" })}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {t("defaults.deleteDescription", {
            defaultValue: "This cannot be undone: {{records}}",
            records: request?.scope.records
              .map((record) => record.label)
              .join(", "),
          })}
        </AlertDialogDescription>
        {request && failureRequest === request && (
          <p role="alert">
            {t("defaults.deleteError", {
              defaultValue: "Could not delete. Try again.",
            })}
          </p>
        )}
        <AlertDialogCancel asChild>
          <Button disabled={busy} variant="secondary">
            {t("defaults.cancel", { defaultValue: "Cancel" })}
          </Button>
        </AlertDialogCancel>
        <AlertDialogAction asChild>
          <Button
            disabled={busy || !available}
            loading={busy}
            variant="critical"
            onClick={async (event) => {
              event.preventDefault();
              await confirm();
            }}
          >
            {t("defaults.confirmDelete", { defaultValue: "Delete" })}
          </Button>
        </AlertDialogAction>
      </AlertDialogContent>
    </AlertDialog>
  );
};
