import { Shell } from "@bezny/base";
import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import { atom } from "jotai";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";
import { AdminEntityNavigation } from "../src/admin-entity-navigation.js";
import { AdminHeader, AdminLanguageMenuItems } from "../src/admin-header.js";
import { createAdminI18n } from "../src/admin-i18n.js";
import { AdminKeyboardNavigation } from "../src/admin-keyboard-navigation.js";

import "@bezny/base/style.css";

const params = new URLSearchParams(location.search);
const pagesDiscoverable = atom(true);
const FixtureLayout = () => {
  const [customHost, setCustomHost] = useState<HTMLDivElement | null>(null);
  const [appliedStatus, setAppliedStatus] = useState("");
  if (params.has("discovery")) {
    return (
      <Shell navigation={<AdminEntityNavigation />}>
        <AdminKeyboardNavigation />
        <h1>Book collection</h1>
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
const entities = [
  { key: "books", label: "Books", singularLabel: "Book" },
  { key: "pages", label: "Pages", singularLabel: "Page" },
].map((entity) => {
  const records = [
    { id: "1", title: `Sample ${entity.singularLabel}` },
    { id: "2", title: `Another ${entity.singularLabel}` },
  ];
  return defineAdminEntity({
    ...entity,
    ...(entity.key === "pages" ? { discoverable: pagesDiscoverable } : {}),
    adapter: {
      get: (id) =>
        Promise.resolve(records.find((record) => record.id === id) ?? null),
      list: () => Promise.resolve({ items: records, total: records.length }),
    },
    filters: [
      { key: "search", label: "Search" },
      {
        key: "status",
        label: "Status",
        options: [{ label: "Draft", value: "draft" }],
      },
    ],
    parseValues: (): never => {
      throw new Error("This collection is read-only.");
    },
    reference: ({ id, title }) => ({ id, label: title }),
  });
});
const app = createAdminApplication({
  entities,
  history: createMemoryHistory({
    initialEntries: [params.has("discovery") ? "/books" : "/"],
  }),
  ...(params.get("dir") === "rtl"
    ? { i18n: createAdminI18n({ lng: "ar" }) }
    : {}),
  ...(params.has("portal") || params.has("discovery")
    ? { Root: FixtureLayout }
    : {}),
});
if (params.has("discovery")) {
  window.addEventListener("withdraw-pages-discovery", () => {
    app.store.set(pagesDiscoverable, false);
  });
}
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing test fixture root");
}
createRoot(root).render(<AdminApplicationProvider application={app} />);
