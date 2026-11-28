import { Shell } from "@bezny/base";
import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

import { AdminEntityNavigation } from "../src/admin-entity-navigation.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";
import { createAdminI18n } from "../src/admin-i18n.js";

import "@bezny/base/style.css";

const FixtureLayout = () => (
  <Shell navigation={<AdminEntityNavigation />}>
    <Outlet />
  </Shell>
);
const Books = () => <h1>Book collection</h1>;
const Pages = () => <h1>Page collection</h1>;
const rtl = new URLSearchParams(location.search).get("dir") === "rtl";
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
