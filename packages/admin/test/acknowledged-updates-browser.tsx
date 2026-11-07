/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "@bezny/admin/application";
import { AdminHeader } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { AdminLayout } from "@bezny/admin/layout";
import { Outlet } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";
import "@bezny/admin/style.css";

const parameters = new URLSearchParams(location.search);
document.documentElement.className =
  parameters.get("theme") === "dark" ? "bezny-dark" : "bezny-light";
const translations = createAdminI18n({
  lng: parameters.get("language") ?? "en",
});
let record = { id: "1", title: "Stored title" };
let reads = 0;
let writes = 0;
let unavailable = false;
const writeRecord = (title: string) => {
  writes += 1;
  record = { id: "1", title: `${title} (server)` };
  return Promise.resolve({ success: true });
};
const entity = defineAdminEntity({
  adapter: {
    get: () => {
      reads += 1;
      return unavailable
        ? Promise.reject(new Error("Private read diagnostic"))
        : Promise.resolve(record);
    },
    list: () => Promise.resolve({ items: [record], total: 1 }),
    update: async (_id, values): Promise<undefined> => {
      await writeRecord(values.title);
    },
  },
  form: { fields: [{ key: "title", label: "Title", required: true }] },
  key: "documents",
  label: "Documents",
  parseValues: (value: unknown) => {
    if (
      !value ||
      typeof value !== "object" ||
      !("title" in value) ||
      typeof value.title !== "string"
    ) {
      throw new Error("Invalid title");
    }
    return { title: value.title };
  },
  reference: (value: typeof record) => ({ id: value.id, label: value.title }),
  singularLabel: "Document",
});
const Root = () => (
  <AdminLayout header={<AdminHeader title="Acknowledged updates" />}>
    <Outlet />
  </AdminLayout>
);
const application = createAdminApplication({
  Root,
  entities: [entity],
  i18n: translations,
});
const container = document.querySelector("#root");
if (!container) {
  throw new Error("Missing root");
}
createRoot(container).render(
  <AdminApplicationProvider application={application} />
);
Object.assign(window, {
  acknowledgedUpdates: {
    edit: () => application.router.navigate({ to: "/documents/1/edit" }),
    fail: () => {
      unavailable = true;
    },
    labels: {
      error: translations.t("beznyAdmin:error"),
      retry: translations.t("beznyAdmin:retry"),
      save: translations.t("beznyAdmin:defaults.save"),
    },
    reads: () => reads,
    recover: () => {
      unavailable = false;
    },
    writes: () => writes,
  },
});
