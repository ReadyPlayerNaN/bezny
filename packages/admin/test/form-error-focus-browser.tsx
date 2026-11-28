/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import type { AdminEntityForm } from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "@bezny/admin/application";
import { AdminHeader } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { AdminEntityNavigation, AdminLayout } from "@bezny/admin/layout";
import { AdminPage } from "@bezny/admin/page";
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
let pending:
  | ReturnType<typeof Promise.withResolvers<{ id: string; label: string }>>
  | undefined;
let writes = 0;
let pendingDelete:
  | ReturnType<typeof Promise.withResolvers<undefined>>
  | undefined;
let deletes = 0;
const remove = () => {
  deletes += 1;
  pendingDelete = Promise.withResolvers<undefined>();
  return pendingDelete.promise;
};
const mutate = () => {
  writes += 1;
  pending = Promise.withResolvers<{ id: string; label: string }>();
  return pending.promise;
};
const form: AdminEntityForm = {
  defaultValues: { notes: "", title: "" },
  errors: () => ({
    locked: "Cannot edit",
    notes: "Review notes",
    title: "Already used",
  }),
  fields: [
    { disabled: true, key: "locked", label: "Locked" },
    {
      key: "title",
      label: parameters.has("longField")
        ? "DocumentIdentifier".repeat(15)
        : "Title",
      ...(parameters.has("longField") && {
        help: "DocumentExplanation".repeat(15),
      }),
      required: true,
    },
    { key: "notes", label: "Notes" },
  ],
};
const entity = defineAdminEntity({
  actions: [
    {
      id: "revise",
      label: () =>
        parameters.has("longCommand")
          ? "CommandIdentifier".repeat(15)
          : "Revise",
      operation: {
        execute: async () => {
          await mutate();
          return parameters.has("actionCompletion")
            ? { message: "Revision applied." }
            : {};
        },
        input: form,
      },
      target: "record",
    },
  ],
  adapter: {
    create: mutate,
    get: () => Promise.resolve({ id: "1", label: "Document" }),
    list: () => {
      const items = [{ id: "1", label: "Document" }];
      if (parameters.has("clearSelectionFocus")) {
        items.push({ id: "2", label: "Second document" });
      }
      return Promise.resolve({ items, total: items.length });
    },
    update: mutate,
    ...(parameters.has("deleteRetry") && { remove }),
  },
  category: [
    { key: "content", label: "Editorial content" },
    { key: "publishing", label: "Publishing and documentation" },
    { key: "internal", label: "Internal reference documents" },
  ],
  form,
  key: "documents",
  label: "Documents",
  parseValues: (value: unknown) => value,
  reference: (record) => record,
  singularLabel: "Document",
});
const crowdedHeader = parameters.has("crowdedHeader");
const Root = () => (
  <AdminLayout
    header={
      <AdminHeader
        title={crowdedHeader ? "Editorial document administration" : "Library"}
        tools={
          crowdedHeader && (
            <>
              <button type="button">Review queue</button>
              <button type="button">Publishing tools</button>
            </>
          )
        }
      />
    }
    navigation={crowdedHeader && <AdminEntityNavigation />}
  >
    {parameters.has("longHeading") ? (
      <AdminPage
        heading={"DocumentIdentifier".repeat(15)}
        actions={
          <>
            <Button>{"ReviewIdentifier".repeat(15)}</Button>
            <button type="button">Publish</button>
          </>
        }
      />
    ) : (
      <Outlet />
    )}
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
  formErrorFocus: {
    deletes: () => deletes,
    labels: {
      palette: translations.t("beznyAdmin:chrome.palette"),
      save: translations.t("beznyAdmin:defaults.save"),
    },
    reject: () => pending?.reject(new Error("conflict")),
    rejectDelete: () => pendingDelete?.reject(new Error("conflict")),
    resolve: () => pending?.resolve({ id: "1", label: "Document" }),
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
