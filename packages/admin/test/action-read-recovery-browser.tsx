/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import type { AdminFormValues } from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "@bezny/admin/application";
import { useAdminEntityCommands } from "@bezny/admin/commands";
import { adminSelectionAtom } from "@bezny/admin/entities";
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
let readError = false;
let held: ReturnType<typeof Promise.withResolvers<null>> | undefined;
let reads = 0;
const writes: { ids: readonly string[]; values: AdminFormValues }[] = [];
const entity = defineAdminEntity({
  actions: [
    {
      id: "pause",
      label: () => "Pause queues",
      operation: {
        confirm: () => "Pause the captured queues?",
        execute: (scope, values) => {
          writes.push({ ids: scope.ids, values });
          if (writes.length === 1) {
            readError = true;
            return Promise.resolve(
              parameters.get("mode") === "full"
                ? { message: "All queues paused" }
                : { failedIds: ["b"], message: "Beta needs retry" }
            );
          }
          return Promise.resolve({ message: "Completed" });
        },
        input: { fields: [{ key: "reason", label: "Reason", required: true }] },
      },
      target: "selection",
    },
  ],
  adapter: {
    list: async () => {
      reads += 1;
      if (held) {
        await held.promise;
      }
      if (readError) {
        throw new Error("Private transport diagnostics");
      }
      return {
        items: [
          { id: "a", label: "Alpha" },
          { id: "b", label: "Beta" },
          { id: "other", label: "Other" },
        ],
        total: 3,
      };
    },
  },
  key: "queues",
  label: "Queues",
  parseValues: (value: unknown) => value,
  reference: (record: { id: string; label: string }) => record,
  singularLabel: "Queue",
});
const GroupControls = () => {
  const commands = useAdminEntityCommands();
  return (
    <Button
      onClick={(event) => {
        void commands
          .forRecords(["a", "b"], { returnFocus: event.currentTarget })[0]
          ?.execute();
      }}
    >
      Group action
    </Button>
  );
};
const Root = () => (
  <AdminLayout header={<AdminHeader title="Operations" />}>
    <GroupControls />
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
  actionReadRecovery: {
    hold: () => {
      held = Promise.withResolvers<null>();
    },
    labels: {
      cancel: translations.t("beznyAdmin:chrome.cancel"),
      done: translations.t("beznyAdmin:chrome.done"),
      error: translations.t("beznyAdmin:error"),
      retry: translations.t("beznyAdmin:retry"),
    },
    reads: () => reads,
    resolve: () => {
      readError = false;
      held?.resolve(null);
      held = undefined;
    },
    select: () =>
      application.store.set(adminSelectionAtom, {
        entity: "queues",
        ids: ["other"],
      }),
    selection: () => application.store.get(adminSelectionAtom)?.ids,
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
