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
import { AdminProgressStatus } from "./admin-progress-status.js";

import styles from "./admin-chrome.module.scss";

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
const deletePreviewLimit = 5;
const DeleteDescription = ({
  request,
}: {
  request: AdminDeletionRequest | null;
}) => {
  const { t, i18n } = useTranslation("beznyAdmin");
  const labels = request?.scope.records ?? [];
  const language = i18n.resolvedLanguage ?? i18n.language;
  const formatCount = useMemo(
    () => new Intl.NumberFormat(language),
    [language]
  );
  const formatList = useMemo(() => new Intl.ListFormat(language), [language]);
  const preview = labels.slice(0, deletePreviewLimit).map(({ label }) => label);
  const remaining = labels.length - preview.length;
  if (remaining > 0) {
    preview.push(
      t("defaults.deletePreviewMore", {
        count: remaining,
        formattedCount: formatCount.format(remaining),
      })
    );
  }
  const records = formatList.format(preview);
  if (request?.target !== "selection") {
    return (
      <AlertDialogDescription>
        {t("defaults.deleteDescription", { records })}
      </AlertDialogDescription>
    );
  }
  return (
    <>
      <AlertDialogDescription>
        {t("defaults.deleteSelectionDescription", {
          formattedCount: formatCount.format(labels.length),
        })}
      </AlertDialogDescription>
      <section
        className={styles.deletePreview}
        aria-label={t("defaults.deletePreview")}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users need to scroll the preview.
        tabIndex={0}
      >
        {records}
      </section>
    </>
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
  const collectionFocusScope = useRef<HTMLElement | null>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const dialogContent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (request) {
      focusTarget.current = request.returnFocus;
      collectionFocusScope.current = null;
    }
  }, [request]);
  useEffect(() => () => setRequest(null), [setRequest]);
  useEffect(() => {
    if (!busy && request && failureRequest === request) {
      const button = confirmButton.current;
      if (!button) {
        return;
      }
      const { activeElement, body } = button.ownerDocument;
      if (activeElement === body || activeElement === dialogContent.current) {
        button.focus();
      }
    }
  }, [busy, failureRequest, request]);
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
      const origin = focusTarget.current;
      const main =
        origin?.closest("main") ??
        origin?.closest("header")?.parentElement?.querySelector("main") ??
        null;
      try {
        await session.remove(scope.entity.key, scope.ids);
      } catch {
        if (store.get(adminDeletionRequestAtom) === request) {
          setFailureRequest(request);
        }
        return;
      }
      if (store.get(adminDeletionRequestAtom) !== request) {
        return;
      }
      collectionFocusScope.current = main;
      store.set(adminSelectionAtom, null);
      try {
        await navigate({ entity: scope.entity.key, view: "list" });
      } catch {
        // The write succeeded; a navigation error must not offer deletion retry.
        collectionFocusScope.current = null;
      }
      if (store.get(adminDeletionRequestAtom) === request) {
        setRequest(null);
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
        ref={dialogContent}
        className={
          request?.target === "selection" ? styles.bulkDeleteDialog : undefined
        }
        dir={i18n.dir()}
        onEscapeKeyDown={(event) => {
          if (busy) {
            event.preventDefault();
          }
        }}
        onCloseAutoFocus={(event) => {
          const target =
            collectionFocusScope.current?.querySelector<HTMLElement>(
              "[data-admin-page-heading-row] > h1"
            ) ?? focusTarget.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <AlertDialogTitle>
          {t("defaults.deleteTitle", { defaultValue: "Delete records?" })}
        </AlertDialogTitle>
        <DeleteDescription request={request} />
        <AdminProgressStatus>
          {busy ? t("defaults.deleting") : ""}
        </AdminProgressStatus>
        {request && failureRequest === request && (
          <p role="alert">
            {t("defaults.deleteError", {
              defaultValue: "Could not delete. Try again.",
            })}
          </p>
        )}
        <div className={styles.deleteActions}>
          <AlertDialogCancel asChild>
            <Button disabled={busy} variant="secondary">
              {t("defaults.cancel", { defaultValue: "Cancel" })}
            </Button>
          </AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              ref={confirmButton}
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
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
};
