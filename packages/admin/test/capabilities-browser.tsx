/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "@bezny/admin/application";
import { AdminHeader } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { AdminLayout } from "@bezny/admin/layout";
import { Outlet } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";
import "@bezny/admin/style.css";

const parameters = new URLSearchParams(location.search);
const theme = parameters.get("theme") === "dark" ? "dark" : "light";
const nestedTheme = parameters.has("nestedTheme");
const oppositeTheme = theme === "dark" ? "light" : "dark";
document.documentElement.className = `bezny-${nestedTheme ? oppositeTheme : theme}`;
const translations = createAdminI18n({
  lng: parameters.get("language") ?? "en",
});
const writes: unknown[] = [];
let fail = true;
let failure = false;
const records = [{ email: "alpha@example.test", id: "1", label: "Alpha" }];
const paginated = parameters.has("holdPages");
const pendingPages = new Map<number, (succeeds: boolean) => void>();
const pageRecords = [
  ...records,
  { email: "bravo@example.test", id: "2", label: "Bravo" },
  { email: "charlie@example.test", id: "3", label: "Charlie" },
];
const entity = defineAdminEntity({
  actions: [
    {
      id: "archive",
      label: () => "Archive",
      operation: {
        confirm: () => "Archive this document?",
        execute: (scope, values) => {
          writes.push({ ids: scope.ids, values });
          if (fail) {
            fail = false;
            return Promise.reject(new Error("transport failure"));
          }
          return Promise.resolve({ message: "Archived successfully" });
        },
        input: { fields: [{ key: "reason", label: "Reason", required: true }] },
      },
      target: "record",
    },
  ],
  adapter: {
    create: (values) => {
      writes.push(values);
      return Promise.resolve({
        email: "created@example.test",
        id: "2",
        label: "Created",
      });
    },
    list: ({ page }) => {
      if (!paginated) {
        return failure
          ? Promise.reject(new Error("private failure"))
          : Promise.resolve({ items: records, total: records.length });
      }
      const result = {
        items: pageRecords.slice(page - 1, page),
        total: pageRecords.length,
      };
      if (page === 1) {
        return Promise.resolve(result);
      }
      const { promise, resolve, reject } =
        Promise.withResolvers<typeof result>();
      pendingPages.set(page, (succeeds) => {
        pendingPages.delete(page);
        if (succeeds) {
          resolve(result);
        } else {
          reject(new Error("private pagination failure"));
        }
      });
      return promise;
    },
  },
  filters: [
    { before: "until", key: "from", label: "From", type: "date" },
    { key: "until", label: "Until", type: "date" },
    { key: "minimum", label: "Minimum", min: 0, step: 0.5, type: "number" },
  ],
  form: {
    fields: [
      { key: "label", label: "Title", required: true },
      { key: "email", label: "Email", required: true, type: "email" },
      { key: "password", label: "Password", minLength: 8, type: "password" },
      { key: "scheduled", label: "Scheduled", type: "date" },
      {
        key: "state",
        label: "State",
        options: [{ label: "Draft", value: "draft" }],
        type: "select",
      },
    ],
    resolver: (values) =>
      Promise.resolve(
        String(values.email).includes("@")
          ? { errors: {}, values }
          : {
              errors: {
                email: { message: "Enter an email address", type: "validate" },
              },
              values: {},
            }
      ),
  },
  key: "documents",
  label: "Documents",
  ...(paginated && { pageSize: 1 }),
  parseValues: (value: unknown) => value,
  reference: (record: { id: string; label: string; email: string }) => record,
  singularLabel: "Document",
});
const Root = () => (
  <AdminLayout header={<AdminHeader title="Library" />}>
    <Outlet />
  </AdminLayout>
);
const remoteAttempts: string[] = [];
const sourceLabel = parameters.has("longSource")
  ? `Directory${"LongSource".repeat(95)}`
  : "Directory";
const application = createAdminApplication({
  Root,
  entities: [entity],
  i18n: translations,
  searchSources: [
    {
      id: "directory",
      label: sourceLabel,
      search: ({ query, signal }) => {
        signal.throwIfAborted();
        remoteAttempts.push(query);
        if (
          query === "retry probe" &&
          remoteAttempts.filter((entry) => entry === query).length < 3
        ) {
          return Promise.reject(new Error("private remote failure"));
        }
        return Promise.resolve(
          query
            ? [
                {
                  execute: () => {
                    writes.push("remote");
                  },
                  id: "remote",
                  label: "Remote profile",
                },
              ]
            : []
        );
      },
    },
  ],
});
const container = document.querySelector("#root");
if (!container) {
  throw new Error("Missing root");
}
if (nestedTheme) {
  container.classList.add(`bezny-${theme}`);
}
const root = createRoot(container);
root.render(<AdminApplicationProvider application={application} />);
Object.assign(window, {
  capabilities: {
    application,
    fail: () => {
      failure = true;
      void application.session.refresh();
    },
    labels: {
      apply: translations.t("beznyAdmin:chrome.applyCommand"),
      calendar: translations.t("beznyAdmin:chrome.calendarOpen"),
      create: translations.t("beznyAdmin:create", { entity: "document" }),
      done: translations.t("beznyAdmin:chrome.done"),
      palette: translations.t("beznyAdmin:chrome.palette"),
      remoteRetry: translations.t("beznyAdmin:chrome.searchRetry", {
        source: sourceLabel,
      }),
      remoteRetryAction: translations.t("beznyAdmin:chrome.searchRetryAction"),
      retry: translations.t("beznyAdmin:retry"),
      save: translations.t("beznyAdmin:defaults.save"),
      search: translations.t("beznyAdmin:chrome.searchCommands"),
      today: translations.t("beznyAdmin:chrome.calendarToday"),
    },
    recover: () => {
      failure = false;
    },
    remoteAttempts,
    writes,
  },
  paginationProbe: {
    finish: (page: number, succeeds: boolean) =>
      pendingPages.get(page)?.(succeeds),
    pending: (page: number) => pendingPages.has(page),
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
