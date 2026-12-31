/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import type {
  AdminFormValues,
  AdminSubscriptionObserver,
} from "@bezny/admin/adapters";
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
const mode = parameters.get("mode");
let failed = false;
let reads = 0;
const leases: {
  observer: AdminSubscriptionObserver;
  signal: AbortSignal;
  closed: boolean;
}[] = [];
const writes: { ids: readonly string[]; values: AdminFormValues }[] = [];
const fail = () => {
  failed = true;
  leases.at(-1)?.observer.onError(new Error("Private source diagnostic"), {
    dataUnavailable: true,
  });
};
const entity = defineAdminEntity({
  actions: [
    {
      id: "pause",
      label: () => "Pause queues",
      operation: {
        confirm: () => "Pause the captured queues?",
        execute: (scope, values) => {
          writes.push({ ids: scope.ids, values });
          if (mode !== "idle" && writes.length === 1) {
            fail();
            return Promise.resolve(
              mode === "full"
                ? { message: "All queues paused" }
                : { failedIds: ["b"], message: "Beta needs retry" }
            );
          }
          if (mode === "partial" && writes.length === 2) {
            return Promise.resolve({
              failedIds: ["b"],
              message: "Beta still needs retry",
            });
          }
          return Promise.resolve({ message: "Completed" });
        },
        input: { fields: [{ key: "reason", label: "Reason", required: true }] },
      },
      target: "selection",
    },
  ],
  adapter: {
    list: () => {
      reads += 1;
      return Promise.resolve({
        items: [
          { id: "a", label: "Alpha" },
          { id: "b", label: "Beta" },
          { id: "other", label: "Other" },
        ],
        total: 3,
      });
    },
    subscribe: (observer, { signal }) => {
      const lease = { closed: false, observer, signal };
      leases.push(lease);
      if (failed) {
        observer.onError(new Error("Private source diagnostic"), {
          dataUnavailable: true,
        });
      }
      return () => {
        lease.closed = true;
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
  authoritativeStream: {
    fail,
    labels: {
      done: translations.t("beznyAdmin:chrome.done"),
      error: translations.t("beznyAdmin:error"),
      retry: translations.t("beznyAdmin:retry"),
    },
    leases: () =>
      leases.map(({ closed, signal }) => ({ aborted: signal.aborted, closed })),
    reads: () => reads,
    resolve: () => {
      failed = false;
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
