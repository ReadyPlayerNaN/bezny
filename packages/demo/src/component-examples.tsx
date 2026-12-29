import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
  Heading,
  HeadingLevelProvider,
  Markdown,
} from "@bezny/base";
import type { DrawerSide } from "@bezny/base";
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

const drawerSides: DrawerSide[] = ["left", "right", "top", "bottom"];

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Component examples require a root element.");
}

createRoot(root).render(
  <main>
    <Breadcrumbs>
      <BreadcrumbItem>
        <a href="/">Editorial admin</a>
      </BreadcrumbItem>
      <BreadcrumbItem>Component examples</BreadcrumbItem>
    </Breadcrumbs>
    <Heading>Component examples</Heading>
    <HeadingLevelProvider>
      <Markdown content={markdownExample} />
      <section>
        <Heading>Drawer</Heading>
        {drawerSides.map((side) => (
          <Drawer key={side}>
            <DrawerTrigger asChild>
              <Button>Open {side} drawer</Button>
            </DrawerTrigger>
            <DrawerContent side={side}>
              <DrawerTitle>Editorial filters</DrawerTitle>
              <DrawerDescription>
                This drawer opens from the {side} edge.
              </DrawerDescription>
              <DrawerClose asChild>
                <Button>Close</Button>
              </DrawerClose>
            </DrawerContent>
          </Drawer>
        ))}
      </section>
    </HeadingLevelProvider>
  </main>
);
