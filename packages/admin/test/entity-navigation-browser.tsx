import { Shell } from "@bezny/base";
import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import { AdminEntityNavigation } from "../src/admin-entity-navigation.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";
import { AdminHeader, AdminLanguageMenuItems } from "../src/admin-header.js";
import { createAdminI18n } from "../src/admin-i18n.js";

import "@bezny/base/style.css";

const params = new URLSearchParams(location.search);
const FixtureLayout = () => {
  const [customHost, setCustomHost] = useState<HTMLDivElement | null>(null);
  const [appliedStatus, setAppliedStatus] = useState("");
  if (!params.has("portal")) {
    return (
      <Shell navigation={<AdminEntityNavigation />}>
        <Outlet />
      </Shell>
    );
  }
  const options =
    params.get("portal") === "custom" ? { container: customHost } : {};
  return (
    <div className="bezny-dark">
      <div className="bezny-light" ref={setCustomHost} />
      <Shell
        header={
          <AdminHeader
            title="Admin"
            refresh={false}
            account={{
              children: <AdminLanguageMenuItems />,
              onSave: () => Promise.resolve(),
              user: { email: "ada@example.org", name: "Ada" },
              ...options,
            }}
            commandPalette={{
              commands: [
                {
                  execute: () => Promise.resolve(),
                  id: "choose-status",
                  input: {
                    execute: setAppliedStatus,
                    label: "Status",
                    options: [
                      { label: "Draft", value: "draft" },
                      { label: "Published", value: "published" },
                    ],
                    validate: (value) => value === "published",
                    value: "draft",
                  },
                  label: "Choose status",
                },
              ],
              ...options,
            }}
          />
        }
      >
        <Outlet />
        <output aria-label="Applied status">{appliedStatus}</output>
      </Shell>
    </div>
  );
};
const Books = () => <h1>Book collection</h1>;
const Pages = () => <h1>Page collection</h1>;
const rtl = params.get("dir") === "rtl";
const i18n = createAdminI18n();
await i18n.changeLanguage(rtl ? "ar" : "en");
const app = createAdminApplication({
  Root: FixtureLayout,
  entities: (
    [
      ["books", "Books", Books],
      ["pages", "Pages", Pages],
    ] as const
  ).map(([key, label, list]) => ({
    adapter: { list: () => Promise.resolve({ items: [], total: 0 }) },
    key,
    label,
    reference: (record: { id: string }) => ({ id: record.id, label }),
    screens: { list },
    singularLabel: label,
  })),
  history: createMemoryHistory({ initialEntries: ["/books"] }),
  i18n,
  realtime: false,
});
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing test fixture root");
}
createRoot(root).render(<AdminApplicationProvider application={app} />);
