import {
  BreadcrumbItem,
  Breadcrumbs,
  Button,
  ColorInput,
  CopyButton,
  PasswordInput,
  PasswordField,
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
  CalendarView,
  DateRangeField,
  MarkdownField,
  DiffViewer,
  EmptyState,
  InlineAlert,
} from "@bezny/base";
import type { CalendarPeriod, DrawerSide } from "@bezny/base";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { useForm } from "react-hook-form";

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

const proofLink = ({ label }: { label: string }) => (
  <a href="#markdown-example" aria-label={`Proofreading · ${label}`}>
    Proofreading
  </a>
);

const PrintCalendar = () => {
  const [date, setDate] = useState("2026-08-15");
  const [period, setPeriod] = useState<CalendarPeriod>("week");
  return (
    <section id="calendar-example">
      <Heading>Publication calendar</Heading>
      <CalendarView
        date={date}
        period={period}
        events={[
          {
            content: proofLink,
            date: "2026-08-14",
            id: "proof",
            through: "2026-08-15",
          },
          { content: "09:30 · Print issue", date: "2026-08-15", id: "issue" },
        ]}
        onNavigate={(target, view) => {
          setDate(target);
          setPeriod(view);
        }}
      />
    </section>
  );
};

const PrintRange = () => {
  const { control, handleSubmit } = useForm({
    defaultValues: { range: { from: "", through: "" } },
  });
  const [saved, setSaved] = useState("");
  return (
    <section id="date-example">
      <Heading>Print window</Heading>
      <form
        noValidate
        onSubmit={handleSubmit(({ range }) =>
          setSaved(
            `${range.from || "Any start"} – ${range.through || "Any end"}`
          )
        )}
      >
        <DateRangeField
          control={control}
          name="range"
          label="Publication dates"
          help="Leave an end blank for an open range."
        />
        <Button type="submit">Apply dates</Button>
        <output>{saved}</output>
      </form>
    </section>
  );
};

const EditorialNotes = () => {
  const { control, handleSubmit } = useForm({
    defaultValues: { body: "Proofread" },
  });
  const [submitted, setSubmitted] = useState("");
  return (
    <form noValidate onSubmit={handleSubmit(({ body }) => setSubmitted(body))}>
      <MarkdownField
        name="body"
        control={control}
        label="Notes"
        rules={{ required: "Enter notes" }}
      />
      <Button type="submit">Review source</Button>
      <output>{submitted}</output>
    </form>
  );
};

const ReviewPassword = () => {
  const { control, handleSubmit, reset } = useForm({
    defaultValues: { secret: "" },
  });
  return (
    <section id="password-example">
      <Heading>Review access</Heading>
      <form noValidate onSubmit={handleSubmit(() => reset())}>
        <PasswordField
          name="secret"
          control={control}
          label="Review key"
          visibilityLabel="Show key"
          rules={{ required: "Enter a key" }}
          autoComplete="new-password"
        />
        <Button type="submit">Check key</Button>
      </form>
      <PasswordInput
        disabled
        aria-label="Previous key"
        visibilityLabel="Show previous key"
      />
    </section>
  );
};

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
      <section id="inline-example">
        <Heading>Proof status</Heading>
        <InlineAlert
          tone="warning"
          actions={
            <Button asComponent="a" href="#password-example">
              Check access
            </Button>
          }
        >
          Review access expires today.
        </InlineAlert>
      </section>
      <section id="empty-example">
        <Heading>Reviewers</Heading>
        <EmptyState
          title="No reviewers"
          actions={
            <Button asComponent="a" href="#copy-example">
              Share review link
            </Button>
          }
        >
          Invite a colleague to read your draft.
        </EmptyState>
      </section>
      <section id="diff-example">
        <Heading>Revision</Heading>
        <DiffViewer
          fields={[
            {
              after: "The July edition",
              before: "The June edition",
              id: "title",
              label: "Title",
            },
            {
              after: "Check dates before printing.",
              before: null,
              id: "note",
              label: "Note",
            },
          ]}
        />
      </section>
      <section id="markdown-example">
        <Heading>Editorial notes</Heading>
        <EditorialNotes />
      </section>
      <PrintRange />
      <PrintCalendar />
      <ReviewPassword />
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
