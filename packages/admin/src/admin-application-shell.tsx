import { Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { AdminLayoutProps } from "./admin-building-blocks.js";
import { AdminHeader } from "./admin-header.js";
import { AdminEntityNavigation, AdminLayout } from "./admin-layout.js";

export interface AdminApplicationShellProps extends Pick<
  AdminLayoutProps,
  "className" | "footer" | "ref"
> {
  title?: ReactNode;
  tools?: ReactNode;
}

/** Ready-to-use shell for the registered entity routes under AdminApplicationProvider. */
export const AdminApplicationShell = ({
  title,
  tools,
  ...layout
}: AdminApplicationShellProps) => {
  const { t } = useTranslation("beznyAdmin");
  return (
    <AdminLayout
      {...layout}
      header={
        <AdminHeader title={title ?? t("chrome.application")} tools={tools} />
      }
      navigation={<AdminEntityNavigation />}
      navigationLabel={t("chrome.navigation")}
      openNavigationLabel={t("chrome.openNavigation")}
      closeNavigationLabel={t("chrome.closeNavigation")}
      skipLinkLabel={t("chrome.skipToContent")}
    >
      <Outlet />
    </AdminLayout>
  );
};
