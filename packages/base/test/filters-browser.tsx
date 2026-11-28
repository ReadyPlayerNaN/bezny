import { Filters, TagFilter } from "@bezny/base";
import { useState } from "react";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";

const options = [{ label: "Bravo", value: "bravo" }];
const App = () => {
  const [tags, setTags] = useState<string[]>([]);
  return (
    <main className="bezny-dark" dir="rtl">
      <Filters
        items={[
          {
            active: tags.length > 0,
            key: "tags",
            label: "Tags",
            render: ({ autoOpen }) => (
              <TagFilter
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
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing filter fixture root");
}
createRoot(root).render(<App />);
