import { Button, Shell } from "@bezny/base";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";

import { AdminHeader } from "../src/admin-header.js";
import { createAdminI18n } from "../src/admin-i18n.js";

import "@bezny/base/style.css";
import "./header-reflow-browser.scss";

const params = new URLSearchParams(location.search);
const rtl = params.get("dir") === "rtl";
const language = rtl ? "ar" : "en";
const title = rtl
  ? "إدارة إعدادات نشر المقالات"
  : "Publication settings and article history";
const error = rtl
  ? "تعذر تحديث المقالات، حاول مرة أخرى. "
  : "Could not refresh the article collection. Please try again. ";
const i18n = createAdminI18n();
await i18n.changeLanguage(language);
i18n.addResource(language, "beznyAdmin", "error", error.repeat(5));
document.documentElement.dir = rtl ? "rtl" : "ltr";
document.documentElement.lang = language;
const root = document.querySelector<HTMLElement>("#root");
if (!root) {
  throw new Error("Missing test fixture root");
}
createRoot(root).render(
  <I18nextProvider i18n={i18n}>
    <Shell
      header={
        <AdminHeader
          title={title}
          commandPalette={false}
          refresh={{
            execute: () => Promise.reject(new Error("offline")),
            id: "refresh",
            label: "Refresh records",
          }}
          tools={
            <>
              <Button>{title.repeat(3)}</Button>
              <Button>{title.repeat(2)}</Button>
            </>
          }
        />
      }
      navigation={<a href="#collection">Articles</a>}
    >
      <p id="collection">Collection contents</p>
    </Shell>
  </I18nextProvider>
);
