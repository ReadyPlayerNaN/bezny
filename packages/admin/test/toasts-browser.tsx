import { createRoot } from "react-dom/client";

import { AdminToastProvider, useAdminToasts } from "../src/admin-toasts.js";

import "@bezny/base/style.css";

const Publish = () => {
  const { publish } = useAdminToasts();
  return (
    <button
      type="button"
      onClick={() => {
        for (const title of ["First", "Second", "Third", "Fourth"]) {
          publish({ description: "LongUnbrokenNotice".repeat(35), title });
        }
      }}
    >
      Publish notices
    </button>
  );
};
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing toast fixture root");
}
root.setAttribute(
  "dir",
  new URLSearchParams(location.search).get("dir") ?? "ltr"
);
root.classList.add("bezny-dark");
createRoot(root).render(
  <AdminToastProvider options={{ duration: 60_000 }}>
    <Publish />
  </AdminToastProvider>
);
