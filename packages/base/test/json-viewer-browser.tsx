import { JsonViewer } from "@bezny/base";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";

const value = {
  "a/b": { "~key": [{ "": "override" }] },
  message: "Long payload content ".repeat(50),
  status: "active",
};

const params = new URLSearchParams(location.search);
const direction = params.get("dir") === "rtl" ? "rtl" : "ltr";
const stress = params.has("stress");
const createDeepValue = () => {
  let child: unknown = "Deepest leaf";
  for (let depth = 0; depth < 24; depth += 1) {
    child = { [`Level ${depth}`]: child };
  }
  return child;
};
const deepValue = createDeepValue();
const longLabels = {
  raw: "DlouhýRežimRaw".repeat(25),
  tree: "DlouhýStrom".repeat(25),
};

const App = () => {
  const [inspected, setInspected] = useState("");
  return (
    <main>
      <JsonViewer
        value={stress ? deepValue : value}
        {...(stress && { labels: longLabels })}
        label="Task payload"
        dir={direction}
        renderLeaf={({ path, formattedValue }) =>
          path === "/a~1b/~0key/0/" ? (
            <button type="button" onClick={() => setInspected(path)}>
              {formattedValue}
            </button>
          ) : undefined
        }
      />
      <output aria-label="Inspected pointer">{inspected}</output>
      <div className="bezny-dark">
        <div className="bezny-light">
          <JsonViewer value={{ light: true }} label="Nested light payload" />
        </div>
      </div>
    </main>
  );
};

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing fixture root");
}
createRoot(root).render(<App />);
