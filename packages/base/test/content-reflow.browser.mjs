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
  ToggleGroup,
  ToggleGroupItem,
  ToggleInput,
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
      separator: longLabel,
      submit: "Mit dem vorhandenen Benutzerkonto und Passwort anmelden",
      title: longLabel,
    },
    onLogin: unexpectedAction,
    socialProviders: [
      { id: "provider", label: longLabel, onLogin: unexpectedAction },
    ],
  })
);

const fixtureLogo = createElement(
  "svg",
  { viewBox: "0 0 24 24" },
  createElement("circle", { cx: 12, cy: 12, r: 10 })
);

const mobileLoginMarkup = renderToStaticMarkup(
  createElement(LoginScreen, {
    description: "Use your work account to sign in.",
    onLogin: unexpectedAction,
    socialProviders: [
      {
        id: "github",
        label: "GitHub",
        logo: fixtureLogo,
        onLogin: unexpectedAction,
      },
    ],
  })
);

const renderLoginDocument = (markup) =>
  `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}body{margin:0}</style>${markup}`;
const loginDocument = renderLoginDocument(mobileLoginMarkup);

const readColorsAndThumbPosition = (control) =>
  control.evaluate((element) => ({
    inset: Number(
      getComputedStyle(element.firstElementChild).insetInlineStart.replace(
        "px",
        ""
      )
    ),
    thumb: getComputedStyle(element.firstElementChild).backgroundColor,
    track: getComputedStyle(element).backgroundColor,
  }));

test("forced colors distinguish switch state, invalidity and focus", async (context) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  });
  context.after(() => browser.close());
  const page = await browser.newPage({ forcedColors: "active" });
  const markup = renderToStaticMarkup(
    createElement(
      "main",
      null,
      createElement(ToggleInput, { "aria-invalid": true, "aria-label": "Off" }),
      createElement(ToggleInput, { "aria-label": "On", defaultChecked: true }),
      createElement(
        ToggleGroup,
        { defaultValue: "first", type: "single" },
        createElement(ToggleGroupItem, { value: "first" }, "First"),
        createElement(ToggleGroupItem, { value: "second" }, "Second")
      )
    )
  );
  await page.setContent(`<style>${css}</style>${markup}`);
  const off = page.getByRole("switch", { name: "Off" });
  const on = page.getByRole("switch", { name: "On" });
  await expect(off).toHaveCSS("border-top-style", "dashed");
  await expect(on).toHaveCSS("border-top-style", "solid");
  const unchecked = await readColorsAndThumbPosition(off);
  const checked = await readColorsAndThumbPosition(on);
  assert.notEqual(unchecked.track, unchecked.thumb);
  assert.notEqual(checked.track, checked.thumb);
  assert.ok(checked.inset > unchecked.inset);
  await page.keyboard.press("Tab");
  await expect(off).toBeFocused();
  await expect(off).toHaveCSS("outline-style", "auto");
  await expect(off).toHaveCSS("border-top-style", "dashed");
  await expect(page.getByText("First", { exact: true })).toHaveCSS(
    "text-decoration-line",
    "underline"
  );
  await expect(page.getByText("Second", { exact: true })).toHaveCSS(
    "text-decoration-line",
    "none"
  );
});

test("mobile login is frameless and uses standard credential controls", async (context) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  });
  context.after(() => browser.close());
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { height: 844, width: 390 },
  });
  await page.setContent(loginDocument);
  const panel = page.getByRole("region", { name: "Sign in" });
  const form = page.getByRole("form", { name: "Sign in" });
  const email = page.getByLabel("Email");
  const password = page.getByLabel("Password");
  const submit = page.getByRole("button", { exact: true, name: "Sign in" });
  const provider = page.getByRole("button", { exact: true, name: "GitHub" });

  await expect(panel).toHaveCSS("box-shadow", "none");
  await expect(
    page.getByRole("heading", { level: 1, name: "Sign in" })
  ).toHaveCSS("text-align", "center");
  await expect(form).toHaveAccessibleDescription(
    "Use your work account to sign in."
  );
  const formBounds = await form.boundingBox();
  assert.ok(formBounds && formBounds.y < 150 && formBounds.width >= 350);
  await expect(email).toHaveCSS("font-size", "14px");
  await expect(email).toHaveCSS("height", "38px");
  await expect(password).toHaveCSS("font-size", "14px");
  await expect(password).toHaveCSS("height", "38px");
  await expect(submit).toHaveCSS("height", "40px");
  const submitBounds = await submit.boundingBox();
  assert.ok(submitBounds && submitBounds.width < formBounds.width);
  await expect(provider).toHaveCSS("height", "48px");
});

for (const viewport of [
  { height: 260, width: 390 },
  { height: 285, width: 740 },
]) {
  test(`login fits and keeps actions reachable at ${viewport.width}×${viewport.height}`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport,
    });
    await page.setContent(loginDocument);
    await expect(
      page.getByRole("heading", { name: "Sign in" })
    ).toBeInViewport();
    const provider = page.getByRole("button", { exact: true, name: "GitHub" });
    await expect(provider).not.toBeInViewport();
    const tabOrder = [
      page.getByLabel("Email"),
      page.getByLabel("Password"),
      page.getByRole("button", { exact: true, name: "Sign in" }),
      provider,
    ];
    /* oxlint-disable eslint/no-await-in-loop -- Verify each step in the native tab sequence. */
    for (const control of tabOrder) {
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
    }
    /* oxlint-enable eslint/no-await-in-loop */
    await expect(provider).toBeInViewport();
    await expect(provider).not.toHaveCSS("box-shadow", "none");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      viewport.width
    );
  });
}

const providerNames = [
  "Apple",
  "GitHub",
  "GitLab",
  "Google",
  "LinkedIn",
  "Microsoft",
  "Okta",
  "Slack",
];

for (const { width, height } of [
  { height: 568, width: 320 },
  { height: 600, width: 390 },
]) {
  test(`eight logo-only login providers fit without scrolling at ${width}×${height}`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { height, width },
    });
    const markup = renderToStaticMarkup(
      createElement(LoginScreen, {
        description: "Přihlaste se pracovním účtem.",
        labels: {
          separator: "Další možnosti přihlášení",
          title: "Přihlášení do Bezny",
        },
        onLogin: unexpectedAction,
        socialProviders: providerNames.map((name) => ({
          id: name,
          label: name,
          logo: fixtureLogo,
          onLogin: unexpectedAction,
        })),
      })
    );
    await page.setContent(renderLoginDocument(markup));
    const providers = page.getByRole("group", {
      name: "Další možnosti přihlášení",
    });
    const buttons = providers.getByRole("button");
    await expect(buttons).toHaveText(providerNames.map(() => ""));
    const names = await buttons.evaluateAll((elements) =>
      elements.map((button) => ({
        label: button.getAttribute("aria-label"),
        title: button.title,
      }))
    );
    assert.deepEqual(
      names,
      providerNames.map((name) => ({ label: name, title: name }))
    );
    const logo = providers
      .getByRole("button", { exact: true, name: "Google" })
      .locator("svg");
    await expect(logo).toHaveCSS("width", "24px");
    await expect(logo).toHaveCSS("height", "24px");
    const bounds = await buttons.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().toJSON())
    );
    const rows = new Set(bounds.map(({ top }) => top));
    assert.equal(rows.size, 2);
    assert.ok(
      bounds.every(
        (rect) =>
          rect.top >= 0 &&
          rect.bottom <= height &&
          rect.left >= 0 &&
          rect.right <= width &&
          rect.height === 48 &&
          rect.width === 48
      )
    );
    for (const top of rows) {
      const row = bounds.filter((rect) => rect.top === top);
      const left = Math.min(...row.map((rect) => rect.left));
      const right = Math.max(...row.map((rect) => rect.right));
      assert.equal(left + right, width);
    }
  });
}

test("login restores the centered card at the compact breakpoint", async (context) => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  });
  context.after(() => browser.close());
  const page = await browser.newPage({ viewport: { height: 900, width: 639 } });
  await page.setContent(loginDocument);
  const screen = page.getByRole("main");
  const panel = page.getByRole("region", { name: "Sign in" });
  const submit = page.getByRole("button", { exact: true, name: "Sign in" });
  const provider = page.getByRole("button", { exact: true, name: "GitHub" });
  const transparent = "rgba(0, 0, 0, 0)";
  await expect(panel).toHaveCSS("border-top-width", "0px");

  await page.setViewportSize({ height: 900, width: 640 });
  await expect(panel).toHaveCSS("border-top-width", "1px");
  await expect(panel).not.toHaveCSS("box-shadow", "none");
  const bounds = await panel.boundingBox();
  assert.ok(bounds);
  assert.equal(bounds.width, 448);
  assert.ok(Math.abs(bounds.y + bounds.height / 2 - 450) < 1);

  await expect(submit).not.toHaveCSS("background-color", transparent);
  await expect(provider).toHaveCSS("border-top-width", "0px");
  await expect(provider).toHaveCSS("width", "48px");
  await expect(provider).toHaveCSS("height", "48px");
  await expect(provider).toHaveCSS("background-color", transparent);
  await provider.hover();
  await expect(provider).not.toHaveCSS("background-color", transparent);
  await expect(provider).toHaveCSS("border-top-width", "0px");
  await page.mouse.move(0, 0);

  await expect(screen).toHaveCSS("background-color", "rgb(245, 247, 249)");
  await expect(panel).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(screen).toHaveCSS("background-color", "rgb(23, 27, 30)");
  await expect(panel).toHaveCSS("background-color", "rgb(37, 43, 47)");
  await expect(provider).toHaveCSS("background-color", transparent);
});

for (const direction of ["ltr", "rtl"]) {
  test(`long toggle-group items fit and wrap (${direction})`, async (context) => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    context.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { height: 900, width: 320 },
    });
    const markup = renderToStaticMarkup(
      createElement(
        ToggleGroup,
        { "aria-label": "Views", dir: direction, type: "single" },
        createElement(ToggleGroupItem, { value: "first" }, longLabel),
        createElement(ToggleGroupItem, { value: "second" }, longLabel),
        createElement(ToggleGroupItem, { value: "third" }, "Short")
      )
    );
    await page.setContent(
      `<style>${css}html{font-size:200%}</style><main dir="${direction}">${markup}</main>`
    );
    const views = page.getByRole("radiogroup", { name: "Views" });
    const measured = await views.evaluate((group) => {
      const bounds = group.getBoundingClientRect();
      return {
        contained: [...group.children].every((item) => {
          const rect = item.getBoundingClientRect();
          return (
            rect.left >= bounds.left &&
            rect.right <= bounds.right &&
            item.scrollWidth <= item.clientWidth
          );
        }),
        pageWidth: document.documentElement.scrollWidth,
        rows: new Set(
          [...group.children].map((item) => item.getBoundingClientRect().top)
        ).size,
      };
    });
    assert.ok(
      measured.contained && measured.pageWidth === 320 && measured.rows > 1,
      JSON.stringify(measured)
    );
  });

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
      `<html dir="${direction}"><style>${css}html{font-size:200%}</style>${loginMarkup}</html>`
    );
    const form = page.getByRole("form");
    assert.equal(
      await form.evaluate(
        (element) =>
          element.clientWidth >= innerWidth * 0.75 &&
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
