import "@bezny/base/style.css";
import "@bezny/admin/style.css";
import { AdminCommandPalette } from "@bezny/admin/header";
import { createAdminI18n } from "@bezny/admin/i18n";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";

const language = new URLSearchParams(location.search).get("language") ?? "en";
const i18n = createAdminI18n({ lng: language });
const reference = {
  scope: {
    isCurrent: () => true,
    locale: language,
    subscribe: () => () => {
      // This fixture's scope never changes.
    },
  },
  source: {
    resolve: () => Promise.resolve([]),
    search: () => Promise.resolve([{ label: "Alpha result", value: "alpha" }]),
  },
};
const Fixture = () => {
  const [result, setResult] = useState("not executed");
  return (
    <div className="bezny-dark">
      <I18nextProvider i18n={i18n}>
        <AdminCommandPalette
          commands={[
            {
              execute: () => setResult("unexpected direct execution"),
              id: "optional",
              input: {
                allowEmpty: true,
                execute: (value) => setResult(JSON.stringify(value)),
                label: "Quantity",
                type: "number",
                value: "",
              },
              label: "Optional quantity",
            },
            {
              execute: () => setResult("unexpected direct execution"),
              id: "scheduled-date",
              input: {
                execute: (value) => setResult(value),
                label: "Scheduled date",
                maxDate: "2026-06-30",
                minDate: "2026-06-01",
                type: "date",
                value: "2026-06-10",
              },
              label: "Set schedule",
            },
            {
              execute: () => setResult("unexpected direct execution"),
              id: "sorting",
              input: {
                execute: (value) => setResult(value),
                label: "Ordering",
                sorting: {
                  fields: [
                    { key: "title", label: "Title" },
                    { key: "date", label: "Date" },
                  ],
                },
                value: '[{"key":"missing","direction":"asc"}]',
              },
              label: "Change ordering",
            },
            ...[false, true].map((multiple) => ({
              execute: () => setResult("unexpected direct execution"),
              id: multiple ? "references" : "reference",
              input: {
                execute: (value: string) => setResult(value),
                label: "Reference",
                multiple,
                reference,
                validate: (value: string) => value !== "ghost",
                value: multiple ? '["alpha","alpha"]' : "ghost",
              },
              label: multiple ? "Set many references" : "Set one reference",
            })),
          ]}
        />
        <output aria-label="Result">{result}</output>
      </I18nextProvider>
    </div>
  );
};
const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing command fixture root");
}
createRoot(root).render(<Fixture />);
