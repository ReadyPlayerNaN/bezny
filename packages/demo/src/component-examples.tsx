import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ColorInput,
  CopyButton,
  DateTimeInput,
  DurationInput,
  TimeInput,
  TimezoneInput,
  NumberInput,
  RangeInput,
  WeekInput,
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
      <section id="copy-example">
        <Heading>Review link</Heading>
        <p>
          https://
          <wbr />
          example.org/
          <wbr />
          review
        </p>
        <CopyButton text="https://example.org/review">
          Copy review link
        </CopyButton>
        <CopyButton text="">Copy unavailable link</CopyButton>
      </section>
      <section>
        <Heading>Print settings</Heading>
        <label htmlFor="print-time">Daily cutoff</label>
        <TimeInput id="print-time" defaultValue="09:30" />
        <label htmlFor="print-start">First run</label>
        <DateTimeInput id="print-start" defaultValue="2026-08-15T09:30" />
        <label htmlFor="print-duration">Run duration</label>
        <DurationInput
          clockFormat="h:mm"
          name="duration"
          id="print-duration"
          defaultValue="PT30M"
        />
        <label htmlFor="print-zone">Time zone</label>
        <TimezoneInput id="print-zone" defaultValue="Europe/Prague" />
        <label htmlFor="print-week">
          Publication week
          <WeekInput id="print-week" defaultValue="2026-W34" />
        </label>
        <label htmlFor="print-copies">
          Copies
          <NumberInput id="print-copies" defaultValue={1} min={1} />
        </label>
        <span id="ink-label">Ink intensity</span>
        <RangeInput
          aria-labelledby="ink-label"
          id="print-ink"
          defaultValue={75}
          min={0}
          max={100}
        />
        <label htmlFor="print-color">
          Accent color
          <ColorInput id="print-color" defaultValue="#336699" />
        </label>
      </section>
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
