import "@bezny/base/style.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import { AdminKeyboardNavigation } from "../src/admin-keyboard-navigation.js";

import "./navigation-hints-browser.scss";

const actions = Array.from(
  { length: 144 },
  (_, index) => `Action ${index + 1}`
);
const DenseActions = () => {
  const [selected, setSelected] = useState("");
  return (
    <main className="bezny-light">
      <AdminKeyboardNavigation alphabet="wm" />
      <output aria-label="Selection">{selected}</output>
      <div className="actions">
        {actions.map((label, index) => (
          <button
            key={label}
            aria-label={label}
            onClick={() => setSelected(label)}
            type="button"
          >
            {index + 1}
          </button>
        ))}
      </div>
    </main>
  );
};
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing navigation hints fixture root");
}
const params = new URLSearchParams(location.search);
document.documentElement.dir = params.get("dir") === "rtl" ? "rtl" : "ltr";
document.documentElement.classList.toggle("enlarged", params.has("enlarged"));
createRoot(root).render(<DenseActions />);
