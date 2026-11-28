/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals -- Exercise native filter focus in Chromium. */
import test from "node:test";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "./component-browser-server.mjs";

const fixture = await startComponentBrowser("filters-browser");
test.after(fixture.close);

test("the unavailable ModeFilter All action stays focusable without enabled hover paint", async (context) => {
  const page = await fixture.browser.newPage({ reducedMotion: "reduce" });
  context.after(() => page.close());
  await page.goto(`${fixture.url}?mode`);
  await page.getByRole("button", { name: "Warehouse: All" }).press("Enter");
  const all = page.getByRole("button", { exact: true, name: "All" });
  await expect(all).toHaveAttribute("aria-disabled", "true");
  const background = await all.evaluate(
    (element) => getComputedStyle(element).backgroundColor
  );
  // Playwright's hover normally rejects aria-disabled controls.
  await all.hover({ force: true });
  await expect(all).toHaveCSS("background-color", background);
  await all.focus();
  await expect(all).toBeFocused();
  await page.keyboard.press("Enter");
  const option = page.getByRole("checkbox", { name: "Bravo" });
  await expect(option).not.toBeChecked();
  await option.press("Space");
  await expect(all).toBeEnabled();
  await all.hover();
  await expect(all).not.toHaveCSS("background-color", background);
  await all.click();
  await expect(option).not.toBeChecked();
});

test("forced colors do not highlight the unavailable ModeFilter All action", async (context) => {
  const page = await fixture.browser.newPage({
    forcedColors: "active",
    reducedMotion: "reduce",
  });
  context.after(() => page.close());
  await page.goto(`${fixture.url}?mode`);
  await page.getByRole("button", { name: "Warehouse: All" }).press("Enter");
  const all = page.getByRole("button", { exact: true, name: "All" });
  const border = await all.evaluate(
    (element) => getComputedStyle(element).borderTopColor
  );
  await all.hover({ force: true });
  await expect(all).toHaveCSS("border-top-color", border);
  await page.mouse.down();
  await expect(all).toHaveCSS("border-top-color", border);
  await page.mouse.up();
  await page.getByRole("checkbox", { name: "Bravo" }).press("Space");
  await expect(all).toBeEnabled();
  await all.hover();
  await expect(all).not.toHaveCSS("border-top-color", border);
});

test("clearing a staged tag after activation returns focus to Filter", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 480, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  const picker = page.getByRole("button", { exact: true, name: "Filter" });
  await picker.press("Enter");
  const panel = page.getByRole("dialog");
  await expect(panel).toHaveCSS("background-color", "rgb(37, 43, 47)");
  await expect(panel).toHaveCSS("direction", "rtl");
  await page.getByRole("button", { exact: true, name: "Tags" }).press("Enter");
  await expect(panel).toHaveCSS("background-color", "rgb(37, 43, 47)");
  await page.getByRole("checkbox", { name: "Bravo" }).press("Space");
  await page.keyboard.press("Escape");
  const tag = page.getByRole("button", { name: "Tags: Bravo" });
  await expect(tag).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Everything" }).press("Space");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(picker).toBeFocused();
});

test("an explicit body portal overrides the trigger theme but retains direction", async (context) => {
  const page = await fixture.browser.newPage({ colorScheme: "light" });
  context.after(() => page.close());
  await page.goto(`${fixture.url}?body`);
  await page
    .getByRole("button", { exact: true, name: "Filter" })
    .press("Enter");
  const panel = page.getByRole("dialog");
  await expect(panel).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(panel).toHaveCSS("direction", "rtl");
  await page.getByRole("button", { exact: true, name: "Tags" }).press("Enter");
  await expect(page.getByRole("checkbox", { name: "Bravo" })).toBeVisible();
  await expect(panel).toHaveCSS("background-color", "rgb(255, 255, 255)");
});
