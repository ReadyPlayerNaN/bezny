import { Button } from "@bezny/base";
import { useAtomValue } from "jotai";
import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { useTranslation } from "react-i18next";

import { adminActionRequestAtom } from "./admin-action-request.js";
import type { AdminActionRequest } from "./admin-action-request.js";
import type { AdminDataSnapshot } from "./admin-data-session.js";
import { adminDataReadStatus, isAdminDataFresh } from "./admin-data-session.js";

export const AdminActionReadStatus = ({
  busy,
  disabled,
  onRetry,
  retryRef,
  status,
}: {
  busy: boolean;
  disabled: boolean;
  onRetry: () => Promise<void>;
  retryRef: RefObject<HTMLButtonElement | null>;
  status: AdminDataSnapshot["status"];
}) => {
  const { t } = useTranslation("beznyAdmin");
  if (busy || status === "ready") {
    return null;
  }
  return (
    <div>
      <p role={status === "error" ? "alert" : "status"}>
        {t(status === "error" ? "error" : "loading")}
      </p>
      <Button
        ref={retryRef}
        loading={disabled}
        disabled={disabled || status !== "error"}
        onClick={onRetry}
        variant="secondary"
      >
        {t("retry")}
      </Button>
    </div>
  );
};

/** Read-only recovery belongs to the mounted action, never a second mutation. */
export const useAdminActionReadRecovery = (
  request: AdminActionRequest,
  controller: RefObject<AbortController | null>,
  blocked: boolean
) => {
  const { scope } = request;
  const snapshot = useAtomValue(scope.session.snapshotAtom);
  const status = adminDataReadStatus(snapshot);
  const [pending, setPending] = useState(false);
  const locked = useRef(false);
  const restoreFocus = useRef(false);
  const retryRef = useRef<HTMLButtonElement | null>(null);
  const submitRef = useRef<HTMLButtonElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const isCurrent = () => {
    const current = scope.store.get(scope.session.snapshotAtom);
    return (
      scope.store.get(adminActionRequestAtom) === request &&
      controller.current?.signal.aborted === false &&
      current.key === request.key &&
      current.entity === scope.entity.key
    );
  };
  useLayoutEffect(() => {
    if (
      !restoreFocus.current ||
      pending ||
      blocked ||
      status === "loading" ||
      scope.store.get(adminActionRequestAtom) !== request ||
      controller.current?.signal.aborted !== false
    ) {
      return;
    }
    restoreFocus.current = false;
    const active = document.activeElement;
    if (
      active !== retryRef.current &&
      active !== document.body &&
      active?.getAttribute("role") !== "dialog"
    ) {
      return;
    }
    const availableControl =
      submitRef.current && !submitRef.current.disabled
        ? submitRef.current
        : cancelRef.current;
    const target = status === "ready" ? availableControl : retryRef.current;
    target?.focus();
  }, [blocked, controller, pending, request, scope, status]);
  const retry = async () => {
    if (
      locked.current ||
      blocked ||
      !isCurrent() ||
      adminDataReadStatus(scope.store.get(scope.session.snapshotAtom)) !==
        "error"
    ) {
      return;
    }
    locked.current = true;
    setPending(true);
    try {
      await scope.session.refresh();
    } catch {
      // Keep the session's safe error state retryable; no mutation is replayed.
    }
    if (isCurrent()) {
      restoreFocus.current = true;
      locked.current = false;
      setPending(false);
    }
  };
  return {
    cancelRef,
    pending,
    retry,
    retryRef,
    snapshot,
    status,
    submitRef,
    unavailable: !isAdminDataFresh(snapshot),
  };
};
