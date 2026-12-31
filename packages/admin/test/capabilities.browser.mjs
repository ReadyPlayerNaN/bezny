/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native shipped default-screen and palette acceptance. */
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("capabilities-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);

test("registered choices use a native select with a primary touch pointer", async (context) => {
  const page = await fixture.browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { height: 720, width: 390 },
  });
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents/create`);
  const state = page.getByRole("combobox", { name: "State" });
  await expect(state).toBeVisible();
  assert.equal(await state.evaluate((node) => node.tagName), "SELECT");
  await state.selectOption({ label: "Draft" });
  await expect(state.locator("option:checked")).toHaveText("Draft");
  await expect(page.getByRole("listbox")).toHaveCount(0);
});

test("pagination retains the committed page through failure, retry and superseding requests", async (context) => {
  const page = await fixture.browser.newPage();
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents?holdPages`);
  const alpha = page.getByText("Alpha", { exact: true });
  const bravo = page.getByText("Bravo", { exact: true });
  const charlie = page.getByText("Charlie", { exact: true });
  const pageLink = (number) =>
    page.getByRole("link", { exact: true, name: `Page ${number}` });
  const isPending = (number) =>
    page.evaluate((value) => window.paginationProbe.pending(value), number);
  const finish = (number, succeeds) =>
    page.evaluate(
      ([value, ok]) => window.paginationProbe.finish(value, ok),
      [number, succeeds]
    );
  await expect(alpha).toBeVisible();
  await pageLink(2).press("Enter");
  await expect.poll(() => isPending(2)).toBe(true);
  await expect(alpha).toBeVisible();
  await expect(pageLink(1)).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Loading page 2…").last()).toBeVisible();
  await finish(2, false);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(alpha).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("button", { name: "Retry" })
    .press("Enter");
  await expect.poll(() => isPending(2)).toBe(true);
  await pageLink(3).press("Enter");
  await expect.poll(() => isPending(3)).toBe(true);
  await finish(2, true);
  await expect(alpha).toBeVisible();
  await expect(bravo).toHaveCount(0);
  await finish(3, true);
  await expect(charlie).toBeVisible();
  await expect(alpha).toHaveCount(0);
  await expect(pageLink(3)).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect.poll(() => isPending(2)).toBe(true);
  await expect(charlie).toBeVisible();
  await expect(pageLink(3)).toHaveAttribute("aria-current", "page");
  await finish(2, true);
  await expect(bravo).toBeVisible();
  await expect(pageLink(2)).toHaveAttribute("aria-current", "page");
  await page.goForward();
  await expect(charlie).toBeVisible();
  await expect(pageLink(3)).toHaveAttribute("aria-current", "page");
});
for (const [width, gutter, titleSize, axis] of [
  [639, "12px", "24px", "row"],
  [640, "16px", "32px", "row"],
  [1024, "32px", "32px", "row"],
]) {
  test(`admin workspace hierarchy adapts at ${width}px`, async (context) => {
    const page = await fixture.browser.newPage({
      viewport: { height: 900, width },
    });
    context.after(() => page.close());
    await page.goto(`${new URL(fixture.url).origin}/documents`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveCSS(
      "font-size",
      titleSize
    );
    await expect(main).toHaveCSS("padding-inline-start", gutter);
    await expect(main.locator("[data-admin-page-heading-row]")).toHaveCSS(
      "flex-direction",
      axis
    );
    const pagination = main.getByRole("navigation", { name: "Pagination" });
    await expect(pagination).toHaveCSS("flex-direction", axis);
    await expect(pagination).toHaveCSS("flex-wrap", "wrap");
    await expect(pagination.locator(":scope > output")).toHaveCSS(
      "flex-basis",
      width < 640 ? "100%" : "auto"
    );
  });
}
for (const reducedMotion of ["no-preference", "reduce"]) {
  test(`collection paint respects ${reducedMotion} motion preference`, async (context) => {
    const page = await fixture.browser.newPage({ reducedMotion });
    context.after(() => page.close());
    await page.goto(`${new URL(fixture.url).origin}/documents?holdPages`);
    const link = page.getByRole("link", { exact: true, name: "Page 2" });
    await expect(link).toHaveCSS(
      "transition-duration",
      reducedMotion === "reduce" ? "0s" : "0.12s"
    );
    await link.focus();
    await expect(link).toBeFocused();
  });
}
for (const width of [320, 1440]) {
  test(`default form has a readable measure and stacked Select at ${width}px`, async (context) => {
    const page = await fixture.browser.newPage({
      viewport: { height: 900, width },
    });
    context.after(() => page.close());
    await page.goto(`${new URL(fixture.url).origin}/documents/create`);
    const state = page.getByRole("combobox", { name: "State" });
    await expect(state).toBeVisible();
    const geometry = await state.evaluate((trigger) => {
      const label = trigger.labels?.item(0);
      const form = trigger.closest("form");
      return {
        formWidth: form?.getBoundingClientRect().width,
        labelBottom: label?.getBoundingClientRect().bottom,
        labelLeft: label?.getBoundingClientRect().left,
        triggerLeft: trigger.getBoundingClientRect().left,
        triggerTop: trigger.getBoundingClientRect().top,
        triggerWidth: trigger.getBoundingClientRect().width,
      };
    });
    assert.ok(geometry.formWidth <= Math.min(672, width));
    assert.ok(geometry.labelBottom < geometry.triggerTop);
    assert.equal(geometry.labelLeft, geometry.triggerLeft);
    assert.ok(geometry.triggerWidth > geometry.formWidth * 0.9);
    await page.getByText("State", { exact: true }).click();
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(state).toBeFocused();
  });
}
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    test(`registered field portals inherit nested theme and locale ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 720, width: 320 },
      });
      context.after(() => page.close());
      const language = direction === "rtl" ? "ar" : "en";
      await page.goto(
        `${new URL(fixture.url).origin}/documents/create?theme=${theme}&language=${language}&nestedTheme`
      );
      const state = page.getByRole("combobox", { name: "State" });
      await state.press("Space");
      const options = page.getByRole("dialog", { name: "Filter options" });
      await expect(options).toHaveCSS(
        "background-color",
        theme === "dark" ? "rgb(37, 43, 47)" : "rgb(255, 255, 255)"
      );
      await expect(options).toHaveCSS("direction", direction);
      assert.equal(
        await options.evaluate((node) => node.closest("[lang]")?.lang),
        language
      );
      await page.keyboard.press("Escape");
      await expect(state).toBeFocused();
      const labels = await page.evaluate(() => window.capabilities.labels);
      const opener = page.getByRole("button", {
        exact: true,
        name: labels.calendar,
      });
      await opener.press("Enter");
      const calendar = page.getByRole("dialog", { name: labels.calendar });
      await expect(calendar).toHaveCSS("color-scheme", theme);
      await expect(calendar).toHaveCSS("direction", direction);
      assert.equal(
        await calendar.evaluate((node) => node.closest("[lang]")?.lang),
        language
      );
      await expect(
        calendar.getByRole("button", { name: labels.today })
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(opener).toBeFocused();
    });
    test(`remote retry keeps keyboard workflow ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        forcedColors: theme === "dark" ? "active" : "none",
        reducedMotion: "reduce",
        viewport: { height: 320, width: 390 },
      });
      context.after(() => page.close());
      await page.goto(
        `${new URL(fixture.url).origin}/documents?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}&longSource`
      );
      await expect(page.getByText("Alpha", { exact: true })).toBeVisible();
      const labels = await page.evaluate(() => window.capabilities.labels);
      const trigger = page.getByRole("button", {
        exact: true,
        name: labels.palette,
      });
      await trigger.press("Enter");
      const dialog = page.getByRole("dialog", {
        exact: true,
        name: labels.palette,
      });
      const input = dialog.getByRole("combobox", { name: labels.search });
      await input.fill("retry probe");
      const retry = dialog.getByRole("button", { name: labels.remoteRetry });
      await expect(retry).toBeVisible();
      await expect(dialog.getByRole("listbox").getByRole("alert")).toHaveCount(
        0
      );
      await expect(input).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(retry).toBeFocused();
      await expect(retry).toHaveText(labels.remoteRetryAction);
      assert.ok(
        await retry.evaluate((button) => {
          const feedback = button.closest("section").parentElement;
          const bounds = feedback.getBoundingClientRect();
          const rect = button.getBoundingClientRect();
          return (
            rect.left >= bounds.left &&
            rect.right <= bounds.right &&
            rect.top >= bounds.top &&
            rect.bottom <= bounds.bottom
          );
        })
      );
      await page.keyboard.press("Enter");
      await expect(input).toBeFocused();
      await expect(retry).toBeVisible();
      await expect(input).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      await expect(retry).toBeFocused();
      await page.keyboard.press("Space");
      await expect(input).toBeFocused();
      await expect(
        dialog.getByRole("option", { name: "Remote profile" })
      ).toBeVisible();
      await expect(input).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(trigger).toBeFocused();
      assert.deepEqual(
        await page.evaluate(() => ({
          attempts: window.capabilities.remoteAttempts,
          writes: window.capabilities.writes,
        })),
        {
          attempts: ["retry probe", "retry probe", "retry probe"],
          writes: ["remote"],
        }
      );
    });
    test(`capability batch ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        reducedMotion: "reduce",
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(
        `${new URL(fixture.url).origin}/documents?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}`
      );
      await expect(page.getByText("Alpha", { exact: true })).toBeVisible();
      assert.equal(
        await page.getByRole("link", { exact: true, name: "Alpha" }).count(),
        0
      );
      const labels = await page.evaluate(() => window.capabilities.labels);
      const minimum = page.getByRole("button", { name: /^Minimum:/u });
      await minimum.focus();
      await page.keyboard.press("Enter");
      const number = page.getByRole("spinbutton", {
        exact: true,
        name: "Minimum",
      });
      await expect(number).toBeFocused();
      await number.fill("10.5");
      await page
        .getByRole("button", { exact: true, name: labels.apply })
        .click();
      await expect(minimum).toBeFocused();
      assert.deepEqual(
        JSON.parse(new URL(page.url()).searchParams.get("filters")),
        { minimum: "10.5" }
      );
      const from = page.getByRole("button", { name: /^From:/u });
      await from.click();
      const date = page.getByRole("textbox", { exact: true, name: "From" });
      await expect(date).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(from).toBeFocused();
      const palette = page.getByRole("button", {
        exact: true,
        name: labels.palette,
      });
      await palette.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("option", { exact: true, name: "Archive" }).click();
      const dialog = page.getByRole("dialog", { exact: true, name: "Archive" });
      const reason = dialog.getByRole("textbox", {
        exact: true,
        name: "Reason",
      });
      await expect(reason).toBeFocused();
      await reason.fill("Outdated");
      await dialog
        .getByRole("button", { exact: true, name: "Archive" })
        .click();
      await expect(dialog.getByRole("alert")).toBeVisible();
      await expect(reason).toHaveValue("Outdated");
      await page.screenshot({
        path: path.join(fixture.artifacts, `${theme}-${direction}-action.png`),
      });
      await dialog
        .getByRole("button", { exact: true, name: "Archive" })
        .click();
      await expect(dialog.getByText("Archived successfully")).toBeVisible();
      await dialog
        .getByRole("button", { exact: true, name: labels.done })
        .click();
      await expect(palette).toBeFocused();
      await palette.click();
      await page
        .getByRole("combobox", { exact: true, name: labels.search })
        .fill("different match");
      await expect(
        page.getByRole("option", { exact: true, name: "Remote profile" })
      ).toBeVisible();
      await page.screenshot({
        path: path.join(fixture.artifacts, `${theme}-${direction}-search.png`),
      });
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(() =>
          page.evaluate(() => window.capabilities.writes.includes("remote"))
        )
        .toBeTruthy();
      await page.evaluate(() => window.capabilities.fail());
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(page.getByText("private failure")).toHaveCount(0);
      await page.evaluate(() => window.capabilities.recover());
      await page
        .getByRole("alert")
        .locator("..")
        .getByRole("button", { exact: true, name: labels.retry })
        .click();
      await expect(page.getByText("Alpha", { exact: true })).toBeVisible();
      const create = page.getByRole("link", {
        exact: true,
        name: labels.create,
      });
      await expect(create).toHaveAttribute("href", "/documents/create");
      await expect(create).toHaveCSS("cursor", "pointer");
      const [newTab] = await Promise.all([
        page.context().waitForEvent("page"),
        create.click({ modifiers: ["ControlOrMeta"] }),
      ]);
      await expect(newTab).toHaveURL(/\/documents\/create$/u);
      await expect(page).toHaveURL(/\/documents\?/u);
      await newTab.close();
      await create.press("Enter");
      await page
        .getByRole("textbox", { exact: true, name: "Title" })
        .fill("New document");
      await page
        .getByRole("textbox", { exact: true, name: "Email" })
        .fill("invalid");
      await page
        .getByRole("button", { exact: true, name: labels.save })
        .click();
      await expect(page.getByText("Enter an email address")).toBeVisible();
      await expect(
        page.getByRole("textbox", { exact: true, name: "Email" })
      ).toBeFocused();
      await expect(
        page.getByLabel("Password", { exact: true })
      ).toHaveAttribute("type", "password");
      await page.screenshot({
        path: path.join(fixture.artifacts, `${theme}-${direction}-form.png`),
      });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      );
      assert.deepEqual(errors, []);
    });
  }
}
