import {
  DefaultAdminLayout,
  DefaultAdminPage,
  DefaultAdminPageHeader,
} from "@bezny/admin/building-blocks";
import type {
  AdminBuildingBlockOverrides,
  AdminLayoutProps,
  AdminPageProps,
  AdminPageHeaderProps,
} from "@bezny/admin/building-blocks";
import {
  useAdminEntityContext,
  useAdminEntityRegistry,
} from "@bezny/admin/context";
import { AdminHeader } from "@bezny/admin/header";
import { AdminKeyboardNavigation } from "@bezny/admin/keyboard-navigation";
import { AdminEntityNavigation, AdminLayout } from "@bezny/admin/layout";
import { IconButton } from "@bezny/base";
import { Outlet } from "@tanstack/react-router";
import { useAtomValue } from "jotai";
import { Keyboard } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { useTranslation } from "react-i18next";

import { EditorialAccountMenu } from "./editorial-account-menu.js";
import {
  editorialSessionStatusAtom,
  editorialUserAtom,
} from "./editorial-auth-state.js";
import { EditorialLogin } from "./editorial-authentication.js";
import { noticeAtom } from "./editorial-notices.js";

import styles from "./editorial-admin.module.scss";

const EditorialLayout = ({ className, ...props }: AdminLayoutProps) => (
  <DefaultAdminLayout
    {...props}
    className={[styles.application, className].filter(Boolean).join(" ")}
  />
);
const EditorialPage = ({ className, ...props }: AdminPageProps) => (
  <DefaultAdminPage
    {...props}
    className={[styles.page, className].filter(Boolean).join(" ")}
  />
);
const EditorialPageHeader = (props: AdminPageHeaderProps) => (
  <div className={styles.pageHeader}>
    <DefaultAdminPageHeader {...props} />
  </div>
);

export const editorialComponents = {
  Layout: EditorialLayout,
  Page: EditorialPage,
  PageHeader: EditorialPageHeader,
} satisfies AdminBuildingBlockOverrides;

const EditorialWorkspace = ({
  screenRef,
}: {
  screenRef: Ref<HTMLDivElement>;
}) => {
  const { t, i18n } = useTranslation("editorial");
  const [navigationEnabled, setNavigationEnabled] = useState(true);
  const context = useAdminEntityContext();
  let contextLabel = t("noEntity", {
    entity:
      context.entity?.singularLabel.toLocaleLowerCase() ??
      i18n.t("beznyAdmin:entity"),
  });
  if (context.kind === "collection") {
    contextLabel = context.entity?.label ?? "";
  } else if (context.kind === "entity") {
    contextLabel = `${context.entity?.singularLabel} ${context.recordId}`;
  } else if (context.kind === "selection") {
    contextLabel = t("selected", {
      entity: context.entity?.label.toLocaleLowerCase(),
      ids: context.selectedIds.join(", "),
    });
  }
  const notice = useAtomValue(noticeAtom);
  const registry = useAdminEntityRegistry();
  const noticeEntity = notice ? registry.get(notice.entity) : undefined;
  const noticeEntityLabel =
    notice?.count === 1 ? noticeEntity?.singularLabel : noticeEntity?.label;
  const noticeText = notice
    ? t(notice.key, {
        count: notice.count,
        entity:
          notice.key === "deleted"
            ? noticeEntityLabel?.toLocaleLowerCase()
            : noticeEntityLabel,
      })
    : "";
  return (
    <>
      <AdminKeyboardNavigation enabled={navigationEnabled} />
      <AdminLayout
        ref={screenRef}
        header={
          <AdminHeader
            title={t("shell")}
            tools={
              <>
                <IconButton
                  icon={Keyboard}
                  variant="secondary"
                  aria-label={t("keyboardNavigation")}
                  aria-pressed={navigationEnabled}
                  title={t("keyboardNavigation")}
                  onClick={() => setNavigationEnabled((current) => !current)}
                />
                <EditorialAccountMenu />
              </>
            }
          />
        }
        footer={
          <output className={styles.statusBar} aria-label={t("currentContext")}>
            {t("context", { label: contextLabel })}
          </output>
        }
        navigation={<AdminEntityNavigation />}
        navigationLabel={t("navigation")}
        openNavigationLabel={t("openNavigation")}
        closeNavigationLabel={t("closeNavigation")}
      >
        <output aria-label={t("notifications")}>{noticeText}</output>
        <Outlet />
      </AdminLayout>
    </>
  );
};

export const EditorialShell = () => {
  const { i18n, t } = useTranslation("authentication");
  const language = i18n.resolvedLanguage ?? "en";
  useEffect(() => {
    const previousLanguage = document.documentElement.lang;
    const previousDirection = document.documentElement.dir;
    document.documentElement.lang = language;
    document.documentElement.dir = i18n.dir(language);
    return () => {
      document.documentElement.lang = previousLanguage;
      document.documentElement.dir = previousDirection;
    };
  }, [i18n, language]);
  const user = useAtomValue(editorialUserAtom);
  const sessionStatus = useAtomValue(editorialSessionStatusAtom);
  const screen = useRef<HTMLDivElement>(null);
  const previousAuthenticated = useRef<boolean | null>(null);
  const authenticated = Boolean(user);
  useLayoutEffect(() => {
    if (sessionStatus !== "ready") {
      return;
    }
    const previous = previousAuthenticated.current;
    previousAuthenticated.current = authenticated;
    const main = screen.current?.querySelector("main");
    const owner = main?.ownerDocument;
    if (
      previous === null ||
      previous === authenticated ||
      !main ||
      owner?.activeElement !== owner?.body
    ) {
      return;
    }
    const destination = main.querySelector("h1") ?? main;
    if (!destination.hasAttribute("tabindex")) {
      destination.tabIndex = -1;
    }
    destination.focus({ preventScroll: true });
    destination.scrollIntoView?.({ block: "start" });
  }, [authenticated, sessionStatus]);
  if (sessionStatus !== "ready") {
    return (
      <main lang={language} dir={i18n.dir(language)}>
        <output>{t("sessionLoading")}</output>
      </main>
    );
  }
  return user ? (
    <EditorialWorkspace screenRef={screen} />
  ) : (
    <div ref={screen} lang={language} dir={i18n.dir(language)}>
      <EditorialLogin />
    </div>
  );
};
