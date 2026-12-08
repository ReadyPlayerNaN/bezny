import {
  BackgroundReloadIndicator,
  Button,
  ExplicitLoadIndicator,
  StalenessCheckIndicator,
} from "@bezny/base";
import { createContext, useContext, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { adminDataActivityPhase } from "./admin-data-session.js";
import {
  useAdminDataSession,
  useAdminEntityContext,
} from "./admin-entity-context.js";
import { useAdminFormTransition } from "./admin-form-transition.js";

import styles from "./admin-chrome.module.scss";

const ReloadPresentationContext = createContext(false);

/** Presentation only: the session remains the sole owner of retained records. */
export const AdminReloadBoundary = ({ children }: { children: ReactNode }) => {
  const nested = useContext(ReloadPresentationContext);
  const { data, entity } = useAdminEntityContext();
  const session = useAdminDataSession();
  const { t } = useTranslation("beznyAdmin");
  const { phase, run } = useAdminFormTransition();
  const region = useRef<HTMLElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  useLayoutEffect(() => {
    if (!restoreFocus.current || data?.refreshing || phase !== null) {
      return;
    }
    restoreFocus.current = false;
    if (document.activeElement === document.body) {
      (retry.current ?? region.current)?.focus();
    }
  }, [data, phase]);
  if (nested) {
    return children;
  }
  const retained = data?.status === "ready";
  // Retained-page navigation presents its own veil on the records region;
  // this boundary covers same-key reloads and staleness checks.
  const activity = retained ? adminDataActivityPhase(data) : null;
  return (
    <ReloadPresentationContext.Provider value>
      <section
        ref={region}
        tabIndex={-1}
        aria-label={entity?.label ?? t("refresh")}
        aria-busy={data?.refreshing || undefined}
        className={styles.reloadBoundary}
      >
        {activity === "staleness-check" && (
          <span className={styles.stalenessCheckCorner}>
            <StalenessCheckIndicator />
          </span>
        )}
        {activity === "background-reload" && (
          <BackgroundReloadIndicator label={t("refreshing")} showLabel />
        )}
        {activity === "explicit-load" && (
          <ExplicitLoadIndicator label={t("refreshing")} />
        )}
        {retained && data.error !== null && (
          <div>
            {!data.refreshing && <p role="alert">{t("error")}</p>}
            <Button
              ref={retry}
              variant="secondary"
              loading={phase === "retry"}
              disabled={data.refreshing === true}
              onClick={() => {
                restoreFocus.current = document.activeElement === retry.current;
                return run("retry", session.refresh);
              }}
            >
              {t("retry")}
            </Button>
          </div>
        )}
        {children}
      </section>
    </ReloadPresentationContext.Provider>
  );
};
