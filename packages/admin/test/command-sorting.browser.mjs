/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise real keyboard navigation in Chromium. */
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("command-editor-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const language of ["en", "ar"]) {
  test(`command sorting repairs a stale rule inside the themed editor (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      colorScheme: "light",
      viewport: { height: 350, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?language=${language}`);
    const trigger = page.locator("#command-palette-trigger");
    await trigger.press("Enter");
    await page.locator("[cmdk-input]").fill("Change ordering");
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    const form = dialog.locator("form");
    const add = form.locator('[data-sort-focus="add"]');
    await expect(add).toBeFocused();
    const apply = form.locator('button[type="submit"]');
    await apply.press("Enter");
    const feedback = form.getByRole("alert");
    await expect(feedback).toBeVisible();
    await expect(add).toBeFocused();
    await expect(add).toHaveAttribute(
      "aria-describedby",
      await feedback.getAttribute("id")
    );
    await expect(page.getByLabel("Result")).toHaveText("not executed");
    await page.keyboard.press("Enter");
    const direction = form.getByRole("combobox").last();
    await direction.press("Space");
    const options = form.getByRole("listbox");
    await expect(options).toBeVisible();
    const picker = form.getByRole("dialog", { name: "Filter options" });
    const filter = picker.getByRole("combobox");
    await expect(picker).toHaveCSS(
      "direction",
      language === "ar" ? "rtl" : "ltr"
    );
    await expect(picker).toHaveCSS("background-color", "rgb(37, 43, 47)");
    await expect(filter).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(filter).toHaveAttribute(
      "aria-activedescendant",
      await options.getByRole("option").last().getAttribute("id")
    );
    await page.keyboard.press("Enter");
    await expect(direction).toBeFocused();
    const field = form.getByRole("combobox").first();
    await field.press("Space");
    await expect(filter).toBeFocused();
    await filter.fill("Date");
    await page.keyboard.press("ArrowDown");
    await expect(filter).toHaveAttribute(
      "aria-activedescendant",
      await options.getByRole("option", { name: "Date" }).getAttribute("id")
    );
    await page.keyboard.press("Enter");
    await expect(options).toHaveCount(0);
    await expect(field).toBeFocused();
    await expect(field).toHaveText("Date");
    await apply.press("Enter");
    await expect(page.getByLabel("Result")).toHaveText(
      '[{"direction":"desc","key":"date"}]'
    );
    await expect(trigger).toBeFocused();
  });
}
