import {
  Button,
  EntityRowListSkeleton,
  LoadingSkeleton,
  Skeleton,
} from "@bezny/base";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useAdminDataSession } from "./admin-entity-context.js";
import { useAdminFormNavigationLifetime } from "./admin-form-lifetime.js";

export const AdminDefaultLoadingPage = ({
  collection = false,
}: {
  collection?: boolean;
}) => {
  const { t } = useTranslation("beznyAdmin");
  if (collection) {
    return (
      <div aria-label={t("loading")}>
        <EntityRowListSkeleton label={t("loading")} showLabel />
      </div>
    );
  }
  return (
    <LoadingSkeleton label={t("loading")} aria-label={t("loading")} showLabel>
      <Skeleton variant="heading" />
      <Skeleton />
      <Skeleton variant="block" />
    </LoadingSkeleton>
  );
};

export const AdminDefaultCollectionLoadingPage = () => (
  <AdminDefaultLoadingPage collection />
);

const focusRecoveryDestination = (destination: HTMLElement) => {
  if (!destination.hasAttribute("tabindex")) {
    destination.tabIndex = -1;
  }
  destination.focus({ preventScroll: true });
};

/** Errors deliberately use safe localized text, never raw transport diagnostics. */
export const AdminDefaultErrorPage = () => {
  const { t } = useTranslation("beznyAdmin");
  const session = useAdminDataSession();
  const isNavigationAlive = useAdminFormNavigationLifetime();
  const [pending, setPending] = useState(false);
  return (
    <div>
      <p role="alert">{t("error")}</p>
      <Button
        loading={pending}
        focusableWhenLoading
        data-admin-resource-retry=""
        onClick={async (event) => {
          const button = event.currentTarget;
          const owner = button.ownerDocument;
          const main = button.closest("main");
          const location = owner.defaultView?.location.href;
          const recoveryOwner = owner.activeElement === button ? main : null;
          if (recoveryOwner) {
            focusRecoveryDestination(recoveryOwner);
          }
          setPending(true);
          try {
            await session.refresh();
          } catch {
            // Keep the safe error state retryable if refresh itself fails.
          }
          setPending(false);
          const view = owner.defaultView;
          if (!recoveryOwner || !view) {
            return;
          }
          view.requestAnimationFrame(() => {
            if (
              isNavigationAlive?.() === false ||
              !recoveryOwner.isConnected ||
              owner.activeElement !== recoveryOwner ||
              view.location.href !== location
            ) {
              return;
            }
            const destination =
              recoveryOwner.querySelector<HTMLElement>(
                "[data-admin-resource-retry]"
              ) ??
              recoveryOwner.querySelector("h1") ??
              recoveryOwner;
            focusRecoveryDestination(destination);
          });
        }}
      >
        {t("retry")}
      </Button>
    </div>
  );
};
