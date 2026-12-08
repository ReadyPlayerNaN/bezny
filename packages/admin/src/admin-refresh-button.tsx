import { IconButton } from "@bezny/base";
import { RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAdminEntityCommands } from "./admin-entity-commands.js";
import { useAdminEntityContext } from "./admin-entity-context.js";
import type { AdminCommand } from "./admin-entity-model.js";
import { AdminProgressStatus } from "./admin-progress-status.js";

import styles from "./admin-chrome.module.scss";

const minimumRefreshFeedbackMs = 666;

export const AdminRefreshButton = ({
  command,
  loading = false,
}: {
  command: AdminCommand;
  loading?: boolean;
}) => {
  const { t } = useTranslation("beznyAdmin");
  const [pending, setPending] = useState(false);
  const [feedbackActive, setFeedbackActive] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!feedbackActive) {
      return;
    }
    const timeout = setTimeout(() => {
      setFeedbackActive(false);
    }, minimumRefreshFeedbackMs);
    return () => clearTimeout(timeout);
  }, [feedbackActive]);
  const busy = loading || pending || feedbackActive;
  return (
    <>
      <IconButton
        className={styles.iconAction}
        variant="secondary"
        icon={RefreshCw}
        aria-label={command.label}
        loading={busy}
        focusableWhenLoading
        onClick={async () => {
          setPending(true);
          setFeedbackActive(true);
          setFailed(false);
          try {
            await command.execute();
          } catch {
            setFailed(true);
          }
          setPending(false);
        }}
      />
      <AdminProgressStatus>
        {pending ? t("defaults.refreshing") : ""}
      </AdminProgressStatus>
      {failed && (
        <span className={styles.refreshError} role="alert">
          {t("error")}
        </span>
      )}
    </>
  );
};

export const ConnectedAdminRefreshButton = () => {
  const { refresh } = useAdminEntityCommands();
  const { kind, data } = useAdminEntityContext();
  // Background reloads and staleness checks present themselves on the data
  // region; this control only reflects its own explicit reloads.
  const explicitReload =
    data?.refreshing === true && data.reloadOrigin === "explicit";
  return refresh ? (
    <AdminRefreshButton
      command={refresh}
      loading={kind === "loading" || explicitReload}
    />
  ) : null;
};
