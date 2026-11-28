import { Filters, ModeFilter, TagFilter } from "@bezny/base";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";

const options = [{ label: "Bravo", value: "bravo" }];
const portal = new URLSearchParams(location.search).has("body")
  ? { container: null }
  : {};
const App = () => {
  const [tags, setTags] = useState<string[]>([]);
  return (
    <main className="bezny-dark" dir="rtl">
      <Filters
        {...portal}
        items={[
          {
            active: tags.length > 0,
            key: "tags",
            label: "Tags",
            render: ({ autoOpen }) => (
              <TagFilter
                {...portal}
                allLabel="Everything"
                autoOpen={autoOpen}
                label="Tags"
                onChange={setTags}
                options={options}
                value={tags}
              />
            ),
          },
        ]}
      />
    </main>
  );
};
const ModeFixture = () => {
  const [value, setValue] = useState<string | string[] | null>(null);
  return (
    <ModeFilter
      allowAll
      multiple
      label="Warehouse"
      value={value}
      options={options}
      onChange={setValue}
    />
  );
};
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing filter fixture root");
}
createRoot(root).render(
  new URLSearchParams(location.search).has("mode") ? <ModeFixture /> : <App />
);
