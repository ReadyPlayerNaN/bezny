import { Heading, HeadingLevelProvider, Markdown } from "@bezny/base";
import { createRoot } from "react-dom/client";

import "@bezny/base/style.css";

const markdownExample = [
  "# Markdown",
  "",
  "Use **Markdown** to render editorial notes with [links](/), lists and code.",
  "",
  "- Define the story.",
  "- Review the draft.",
  "",
  "```ts",
  'const status = "ready";',
  "```",
].join("\n");

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Component examples require a root element.");
}

createRoot(root).render(
  <main>
    <Heading>Component examples</Heading>
    <HeadingLevelProvider>
      <Markdown content={markdownExample} />
    </HeadingLevelProvider>
  </main>
);
