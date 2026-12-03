/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
  AdminDefaultListPage,
  AdminDefaultDetailPage,
} from "@bezny/admin/application";
import { useAdminEntityContext } from "@bezny/admin/context";
import { adminSelectionAtom } from "@bezny/admin/entities";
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
let reads = 0;
let writes = 0;
const targets: (readonly string[])[] = [];
let readError = false;
let held: ReturnType<typeof Promise.withResolvers<null>> | undefined;
const ReplacementScreen = () => {
  const { data, view } = useAdminEntityContext();
  const record = data?.items[0]?.data;
  const revision =
    record && typeof record === "object" && "revision" in record
      ? String(record.revision)
      : "";
  return view === "detail" ? (
    <AdminDefaultDetailPage key={revision} />
  ) : (
    <AdminDefaultListPage key={revision} />
  );
};
const entity = defineAdminEntity({
  actions: [
    {
      id: "run",
      label: () => "Run",
      operation: {
        execute: (scope) => {
          writes += 1;
          targets.push(scope.ids);
          if (parameters.get("mode") === "recovery") {
            readError = true;
          } else {
            held = Promise.withResolvers<null>();
          }
          return Promise.resolve({ message: "Completed" });
        },
        input: {
          defaultValues: { note: "Draft" },
          fields: [{ key: "note", label: "Note" }],
        },
      },
      target: parameters.get("view") === "selection" ? "selection" : "record",
    },
  ],
  adapter: {
    get: async (id) => {
      reads += 1;
      await held?.promise;
      if (readError) {
        throw new Error("Private transport diagnostic");
      }
      return { id, label: "Alpha", revision: reads };
    },
    list: async () => {
      reads += 1;
      await held?.promise;
      if (readError) {
        throw new Error("Private transport diagnostic");
      }
      const items = [
        { id: "alpha", label: "Alpha", revision: reads },
        { id: "beta", label: "Beta", revision: reads },
      ];
      return { items: writes > 0 ? items.toReversed() : items, total: 2 };
    },
  },
  key: "records",
  label: "Records",
  parseValues: (value: unknown) => value,
  reference: (row: { id: string; label: string }) => row,
  singularLabel: "Record",
  ...(parameters.get("mode") === "replacement"
    ? { screens: { detail: ReplacementScreen, list: ReplacementScreen } }
    : {}),
});
const Root = () => (
  <AdminLayout header={<AdminHeader title="Native actions" />}>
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
const root = createRoot(container);
root.render(<AdminApplicationProvider application={application} />);
Object.assign(window, {
  nativeActionFocus: {
    labels: {
      actions: translations.t("beznyAdmin:defaults.actionMenu"),
      cancel: translations.t("beznyAdmin:chrome.cancel"),
      done: translations.t("beznyAdmin:chrome.done"),
      retry: translations.t("beznyAdmin:retry"),
      row: translations.t("beznyAdmin:defaults.item", { id: "beta" }),
    },
    reconnect: () => {
      application.pause();
      application.connect();
    },
    resolve: () => {
      readError = false;
      held?.resolve(null);
      held = undefined;
    },
    select: () =>
      application.store.set(adminSelectionAtom, {
        entity: "records",
        ids: ["alpha", "beta"],
      }),
    state: () => ({ reads, targets, writes }),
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
