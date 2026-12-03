/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "@bezny/admin/application";
import { useAdminEntityCommands } from "@bezny/admin/commands";
import { AdminHeader } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { AdminLayout } from "@bezny/admin/layout";
import { Button } from "@bezny/base";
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
const profileOf = (data: unknown) => {
  if (typeof data !== "object" || data === null || !("profile" in data)) {
    throw new Error("Expected document profile");
  }
  const { profile } = data;
  if (
    typeof profile !== "object" ||
    profile === null ||
    !("name" in profile) ||
    typeof profile.name !== "string" ||
    !("editable" in profile) ||
    typeof profile.editable !== "boolean" ||
    !("revision" in profile) ||
    typeof profile.revision !== "number"
  ) {
    throw new Error("Invalid document profile");
  }
  return {
    editable: profile.editable,
    name: profile.name,
    revision: profile.revision,
  };
};
let record = {
  id: "first",
  profile: { editable: true, name: "Alpha", revision: 1 },
};
let projections = 0;
let reads = 0;
let writes = 0;
let unavailable = false;
let rejectWrite = true;
let originalRevision: number | undefined;
const entity = defineAdminEntity({
  actions: [
    {
      id: "profile",
      label: () => "Edit document profile",
      operation: {
        execute: (_scope, values, request) => {
          if (rejectWrite) {
            return Promise.reject(new Error("Private write diagnostic"));
          }
          writes += 1;
          originalRevision = profileOf(
            request.initialRecords?.[0]?.data
          ).revision;
          record = {
            ...record,
            profile: { ...record.profile, name: String(values.name) },
          };
          unavailable = true;
          return Promise.resolve({ message: "Profile saved." });
        },
        input: {
          errors: () => ({ name: "Name rejected" }),
          fields: [
            {
              disabled: ({ record: origin }) => !profileOf(origin).editable,
              key: "name",
              label: "Name",
              required: true,
            },
            { key: "notes", label: "Notes", type: "textarea" },
            { key: "password", label: "Password", type: "password" },
          ],
          readValues: ({ record: origin }) => {
            projections += 1;
            return {
              name: profileOf(origin).name,
              notes: "",
              password: "never-prefill",
            };
          },
        },
      },
      target: "record",
    },
  ],
  adapter: {
    get: () => {
      reads += 1;
      return unavailable
        ? Promise.reject(new Error("Private read diagnostic"))
        : Promise.resolve(record);
    },
    list: () => Promise.resolve({ items: [record], total: 1 }),
  },
  key: "documents",
  label: "Documents",
  parseValues: (value: unknown) => value,
  reference: (value: typeof record) => ({ id: value.id, label: "Document" }),
  singularLabel: "Document",
});
const Root = () => {
  const commands = useAdminEntityCommands();
  const command = commands
    .forRecord("first")
    .find((item) => item.id.includes(".action.profile."));
  return (
    <AdminLayout header={<AdminHeader title="Record-scoped actions" />}>
      <Button disabled={!command} onClick={() => command?.execute()}>
        Open profile
      </Button>
      <Outlet />
    </AdminLayout>
  );
};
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
  recordScopedActions: {
    accept: () => {
      rejectWrite = false;
    },
    disable: () => {
      record = { ...record, profile: { ...record.profile, editable: false } };
      return application.session.refresh();
    },
    inspect: () => ({ originalRevision, projections, reads, writes }),
    labels: {
      cancel: translations.t("beznyAdmin:chrome.cancel"),
      done: translations.t("beznyAdmin:chrome.done"),
      retry: translations.t("beznyAdmin:retry"),
    },
    recover: () => {
      unavailable = false;
    },
    refresh: () => {
      record = {
        ...record,
        profile: { ...record.profile, name: "Live update", revision: 2 },
      };
      return application.session.refresh();
    },
  },
});
