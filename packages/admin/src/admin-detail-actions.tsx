import { Button } from "@bezny/base";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AdminActionMenu,
  useAdminActionExecution,
} from "./admin-action-menu.js";
import type { AdminCommand } from "./admin-entity-model.js";
import { useAdminNativeActionTrigger } from "./admin-native-action-origin.js";

export const AdminDetailActions = ({
  commands,
}: {
  commands: readonly AdminCommand[];
}) => {
  const { t, i18n } = useTranslation("beznyAdmin");
  const trigger = useRef<HTMLButtonElement>(null);
  const bindOrigin = useAdminNativeActionTrigger();
  const { execute, failed } = useAdminActionExecution();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const bindTrigger = useCallback(
    (element: HTMLButtonElement | null) => {
      trigger.current = element;
      bindOrigin(element);
      setContainer(element?.closest<HTMLElement>("[dir]") ?? null);
    },
    [bindOrigin]
  );
  return (
    <>
      <AdminActionMenu
        dir={i18n.dir()}
        trigger={trigger}
        commands={commands}
        execute={execute}
        container={container}
        align="end"
      >
        <Button ref={bindTrigger} variant="secondary">
          {t("defaults.actionMenu")}
        </Button>
      </AdminActionMenu>
      {failed && <p role="alert">{t("error")}</p>}
    </>
  );
};
