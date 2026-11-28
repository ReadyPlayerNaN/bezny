/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Check shipped styles at narrow browser widths. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  Badge,
  Button,
  Card,
  CardTitle,
  EntityCard,
  EntityRowList,
  Heading,
  LoginScreen,
  TextInput,
  ValueFilter,
} from "@bezny/base";
import { chromium, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const css = readFileSync(
  new URL(import.meta.resolve("@bezny/base/style.css")),
  "utf-8"
);
const longLabel = "DlouhýNázev".repeat(25);
const content = renderToStaticMarkup(
  createElement(
    "main",
    null,
    createElement(Heading, null, longLabel),
    createElement(Badge, { type: "success" }, longLabel),
    createElement(
      Card,
      null,
      createElement(
        CardTitle,
        {
          actions: [
            createElement(Button, { key: "edit" }, "Edit"),
            createElement(Button, { key: "review" }, longLabel),
          ],
        },
        longLabel
      )
    ),
    createElement(EntityCard, {
      description: longLabel,
      title: longLabel,
      titleHref: "/record",
      versionNumber: 2,
    })
  )
);

const unexpectedAction = () => {
  throw new Error("The static reflow fixture should not dispatch actions");
};
const filterMarkup = renderToStaticMarkup(
  createElement(
    "main",
    null,
    createElement(ValueFilter, {
      label: "Owner",
      onChange: unexpectedAction,
      value: longLabel,
    })
  )
);
const loginMarkup = renderToStaticMarkup(
  createElement(LoginScreen, {
    description: longLabel,
    labels: {
      email: longLabel,
      submit: "Mit dem vorhandenen Benutzerkonto und Passwort anmelden",
    },
    onLogin: unexpectedAction,
    socialProviders: [
      { id: "provider", label: longLabel, onLogin: unexpectedAction },
    ],
  })
);

for (const direction of ["ltr", "rtl"]) {
  test(`long text input prefixes preserve editing space (${direction})`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    const markup = renderToStaticMarkup(
      createElement(TextInput, {
        "aria-label": "Identifier",
        dir: direction,
        prefix: longLabel,
      })
    );
    await page.setContent(`<style>${css}</style>${markup}`);
    const input = page.getByRole("textbox", { name: "Identifier" });
    await page.keyboard.press("Tab");
    await expect(input).toBeFocused();
    assert.equal(
      await input.evaluate((element) => {
        const prefix = element.previousElementSibling.getBoundingClientRect();
        const field = element.getBoundingClientRect();
        const control = element.parentElement;
        return (
          field.width >= control.clientWidth / 2 &&
          control.scrollWidth === control.clientWidth &&
          (element.dir === "rtl"
            ? prefix.left >= field.right
            : prefix.right <= field.left)
        );
      }),
      true
    );
  });
  test(`record rows wrap titles and trailing content (${direction})`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    const row = {
      badge: longLabel,
      description: longLabel,
      id: "record",
      meta: longLabel,
      title: longLabel,
      titleHref: "/record",
      trailing: createElement(Button, null, "Review"),
      versionNumber: 2,
    };
    const markup = renderToStaticMarkup(
      createElement(
        "main",
        null,
        createElement(EntityRowList, {
          rows: [row],
          selectable: true,
          variant: "small",
        }),
        createElement(EntityRowList, { rows: [row] })
      )
    );
    await page.setContent(
      `<html dir="${direction}"><style>${css}</style>${markup}</html>`
    );
    const main = page.getByRole("main");
    assert.equal(
      await main.evaluate(
        (element) =>
          element.scrollWidth === element.clientWidth &&
          document.documentElement.scrollWidth === innerWidth
      ),
      true
    );
    await expect(
      page.getByRole("link", { exact: true, name: longLabel })
    ).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Review" })).toHaveCount(2);
    const checkbox = page.getByRole("checkbox");
    await expect(checkbox).toHaveCSS("opacity", "1");
    await expect(checkbox).not.toBeFocused();
  });
  test(`long filter summaries remain fully readable (${direction})`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    await page.setContent(
      `<html dir="${direction}"><style>${css}</style>${filterMarkup}</html>`
    );
    const badge = page.getByRole("button", { name: `Owner: ${longLabel}` });
    await page.keyboard.press("Tab");
    await expect(badge).toBeFocused();
    assert.equal(
      await badge.evaluate(
        (element) =>
          element.scrollWidth === element.clientWidth &&
          document.documentElement.scrollWidth === innerWidth
      ),
      true
    );
  });
  test(`login actions and descriptions wrap at 320 CSS px (${direction})`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    await page.setContent(
      `<html dir="${direction}"><style>${css}</style>${loginMarkup}</html>`
    );
    const form = page.getByRole("form");
    assert.equal(
      await form.evaluate(
        (element) =>
          element.scrollWidth === element.clientWidth &&
          document.documentElement.scrollWidth === innerWidth
      ),
      true
    );
    const provider = page.getByRole("button", { exact: true, name: longLabel });
    await provider.focus();
    await expect(provider).toBeFocused();
  });
  test(`long headings, badges and cards stay within the viewport (${direction})`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    await page.setContent(
      `<html dir="${direction}"><style>${css}</style>${content}</html>`
    );
    const main = page.getByRole("main");
    assert.equal(
      await main.evaluate(
        (element) =>
          element.scrollWidth === element.clientWidth &&
          document.documentElement.scrollWidth === innerWidth
      ),
      true
    );
    const edit = page.getByRole("button", { exact: true, name: "Edit" });
    await page.keyboard.press("Tab");
    await expect(edit).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { exact: true, name: longLabel })
    ).toBeFocused();
  });
}
