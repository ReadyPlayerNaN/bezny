/// <reference types="vite/client" />
import {
  defineAdminEntity,
  AdminDataUnavailableError,
} from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "@bezny/admin/application";
import { AdminHeader } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { AdminLayout } from "@bezny/admin/layout";
import { Outlet } from "@tanstack/react-router";
import { atom, createStore } from "jotai";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";
import "@bezny/admin/style.css";

const parameters = new URLSearchParams(location.search);
document.documentElement.className =
  parameters.get("theme") === "dark" ? "bezny-dark" : "bezny-light";
const translations = createAdminI18n({
  lng: parameters.get("language") ?? "en",
});
const store = createStore();
const ready = atom(true);
const records = [{ id: "1", label: "Stored" }];
const writes: { mode: string; values: { label: string } }[] = [];
let failRead = false;
let authorityLost = false;
let readGate: ReturnType<typeof Promise.withResolvers<null>> | null = null;
let writeGate: ReturnType<typeof Promise.withResolvers<null>> | null = null;
const entity = defineAdminEntity({
  adapter: {
    create: async (values) => {
      writes.push({ mode: "create", values });
      await writeGate?.promise;
      const record = { id: "2", label: values.label.trim() };
      records.push(record);
      return record;
    },
    get: async (id) => {
      await readGate?.promise;
      if (authorityLost) {
        authorityLost = false;
        throw new AdminDataUnavailableError();
      }
      if (failRead) {
        failRead = false;
        throw new Error("Fixture read failure");
      }
      return records.find((record) => record.id === id) ?? null;
    },
    list: () => Promise.resolve({ items: records, total: records.length }),
    update: async (id, values) => {
      writes.push({ mode: "update", values });
      await writeGate?.promise;
      const record = records.find((item) => item.id === id);
      if (!record) {
        throw new Error("Missing record");
      }
      record.label = values.label.trim();
      return { ...record };
    },
  },
  forms: {
    create: {
      afterSave: "list",
      canSubmit: ({ values }) => String(values.label).trim().length > 0,
      fields: [{ key: "label", label: "Title", required: true }],
      ready,
    },
    update: {
      afterSave: "stay",
      canSubmit: ({ values }) => String(values.label).trim().length > 0,
      cancelDestination: "list",
      fields: [{ key: "label", label: "Title", required: true }],
      ready,
    },
  },
  key: "documents",
  label: "Documents",
  parseValues: (value: unknown) => {
    if (
      !value ||
      typeof value !== "object" ||
      !("label" in value) ||
      typeof value.label !== "string"
    ) {
      throw new Error("Invalid label");
    }
    return { label: value.label };
  },
  reference: (record: { id: string; label: string }) => record,
  singularLabel: "Document",
});
const Root = () => (
  <AdminLayout header={<AdminHeader title="Library" />}>
    <Outlet />
  </AdminLayout>
);
const application = createAdminApplication({
  Root,
  entities: [entity],
  i18n: translations,
  store,
});
const container = document.querySelector("#root");
if (!container) {
  throw new Error("Missing root");
}
const root = createRoot(container);
root.render(<AdminApplicationProvider application={application} />);
Object.assign(window, {
  nativeFormPolicies: {
    failNextRead: () => {
      failRead = true;
    },
    finishRead: () => {
      readGate?.resolve(null);
      readGate = null;
    },
    finishWrite: () => {
      writeGate?.resolve(null);
      writeGate = null;
    },
    holdRead: () => {
      readGate = Promise.withResolvers<null>();
    },
    holdWrite: () => {
      writeGate = Promise.withResolvers<null>();
    },
    labels: {
      cancel: translations.t("beznyAdmin:defaults.cancel"),
      palette: translations.t("beznyAdmin:chrome.palette"),
      retry: translations.t("beznyAdmin:retry"),
      save: translations.t("beznyAdmin:defaults.save"),
    },
    loseAuthority: () => {
      authorityLost = true;
    },
    refresh: () => application.session.refresh(),
    setReady: (value: boolean) => store.set(ready, value),
    writes: () => writes,
  },
});
window.addEventListener(
  "pagehide",
  () => {
    root.unmount();
    application.dispose();
  },
  { once: true }
);
