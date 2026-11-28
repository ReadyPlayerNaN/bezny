/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals -- Exercise native filter focus in Chromium. */
import test from "node:test";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "./component-browser-server.mjs";

const fixture = await startComponentBrowser("filters-browser");
test.after(fixture.close);

test("clearing a staged tag after activation returns focus to Filter", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 480, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  const picker = page.getByRole("button", { exact: true, name: "Filter" });
  await picker.press("Enter");
  await page.getByRole("button", { exact: true, name: "Tags" }).press("Enter");
  await page.getByRole("checkbox", { name: "Bravo" }).press("Space");
  await page.keyboard.press("Escape");
  const tag = page.getByRole("button", { name: "Tags: Bravo" });
  await expect(tag).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Everything" }).press("Space");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(picker).toBeFocused();
});
