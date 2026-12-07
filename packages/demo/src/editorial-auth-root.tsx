import { AdminApplicationShell } from "@bezny/admin/application";
import { useAdminEntityRegistry } from "@bezny/admin/context";
import { AdminKeyboardNavigation } from "@bezny/admin/keyboard-navigation";
import { useAdminToasts } from "@bezny/admin/toasts";
import { useAtomValue, useStore } from "jotai";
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

const EditorialWorkspace = ({
  screenRef,
}: {
  screenRef: Ref<HTMLDivElement>;
}) => {
  const { t } = useTranslation("editorial");
  const [navigationEnabled, setNavigationEnabled] = useState(true);
  const notice = useAtomValue(noticeAtom);
  const registry = useAdminEntityRegistry();
  const store = useStore();
  const { publish } = useAdminToasts();
  useEffect(() => {
    if (!notice || store.get(noticeAtom) !== notice) {
      return;
    }
    store.set(noticeAtom, null);
    const noticeEntity = registry.get(notice.entity);
    const label =
      notice.count === 1 ? noticeEntity?.singularLabel : noticeEntity?.label;
    publish({
      description: t(notice.key, {
        count: notice.count,
        entity: notice.key === "deleted" ? label?.toLocaleLowerCase() : label,
      }),
    });
  }, [notice, publish, registry, store, t]);
  return (
    <>
      <AdminKeyboardNavigation enabled={navigationEnabled} />
      <AdminApplicationShell
        ref={screenRef}
        className={styles.editorialContent}
        title={t("shell")}
        tools={
          <EditorialAccountMenu
            navigationEnabled={navigationEnabled}
            onNavigationEnabledChange={setNavigationEnabled}
          />
        }
      />
    </>
  );
};

export const EditorialAuthRoot = () => {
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
  const { clear } = useAdminToasts();
  useEffect(() => {
    if (!authenticated) {
      clear();
    }
  }, [authenticated, clear]);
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
