/// <reference types="vite/client" />
import { defineAdminEntity } from "@bezny/admin/adapters";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "@bezny/admin/application";
import { useAdminEntityCommands } from "@bezny/admin/commands";
import { useAdminEntityContext } from "@bezny/admin/context";
import { AdminHeader } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { AdminLayout } from "@bezny/admin/layout";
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
let reads = 0;
let writes = 0;
let resolutions = 0;
let readError = false;
let held: ReturnType<typeof Promise.withResolvers<null>> | undefined;
let original: HTMLElement | null = null;
const Rows = () => {
  const { data } = useAdminEntityContext();
  const commands = useAdminEntityCommands();
  return (
    <AdminPage heading="Records">
      {data?.status === "ready" ? (
        data.items.map((item) => (
          <Button
            id={`row-${item.id}`}
            key={`${item.id}:${item.label}`}
            onClick={(event) => {
              original = event.currentTarget;
              void commands
                .forRecords([item.id], {
                  returnFocus: () => {
                    resolutions += 1;
                    return document.querySelector<HTMLElement>(
                      `#row-${CSS.escape(item.id)}`
                    );
                  },
                })[0]
                ?.execute();
            }}
          >
            Action for {item.id}
          </Button>
        ))
      ) : (
        <p>Waiting for the authoritative catalog</p>
      )}
    </AdminPage>
  );
};
const entity = defineAdminEntity({
  actions: [
    {
      id: "run",
      label: () => "Run",
      operation: {
        confirm: () => "Run the captured record?",
        execute: () => {
          writes += 1;
          if (parameters.get("mode") === "recovery") {
            readError = true;
          } else {
            held = Promise.withResolvers<null>();
          }
          return Promise.resolve({ message: "Completed" });
        },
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
        throw new Error("Private transport diagnostic");
      }
      return {
        items: [{ id: "alpha", label: `Alpha revision ${reads}` }],
        total: 1,
      };
    },
  },
  key: "records",
  label: "Records",
  parseValues: (value: unknown) => value,
  reference: (row: { id: string; label: string }) => row,
  screens: { list: Rows },
  singularLabel: "Record",
});
const Root = () => (
  <AdminLayout header={<AdminHeader title="Operations" />}>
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
  actionReturnFocus: {
    labels: {
      cancel: translations.t("beznyAdmin:chrome.cancel"),
      done: translations.t("beznyAdmin:chrome.done"),
      retry: translations.t("beznyAdmin:retry"),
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
    state: () => ({
      originalConnected: original?.isConnected,
      reads,
      resolutions,
      writes,
    }),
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
