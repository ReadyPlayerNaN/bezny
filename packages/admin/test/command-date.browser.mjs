/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise native focus across a nested calendar. */
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("command-editor-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const language of ["en", "ar"]) {
  test(`command calendar inherits locale and keeps keyboard access (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      colorScheme: "light",
      viewport: { height: 350, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?language=${language}`);
    const trigger = page.locator("#command-palette-trigger");
    await trigger.press("Enter");
    await page.locator("[cmdk-input]").fill("Set schedule");
    await page.keyboard.press("Enter");
    const date = page.getByRole("textbox", { name: "Scheduled date" });
    await expect(date).toBeFocused();
    const form = page.getByRole("dialog").locator("form");
    const opener = form.getByRole("button", {
      name: language === "ar" ? "فتح التقويم" : "Open calendar",
    });
    await page.keyboard.press("Tab");
    await expect(opener).toBeFocused();
    await page.keyboard.press("Enter");
    const calendar = form.getByRole("dialog");
    await expect(calendar).toBeVisible();
    await expect(calendar).toHaveCSS(
      "direction",
      language === "ar" ? "rtl" : "ltr"
    );
    await expect(calendar).toHaveCSS("background-color", "rgb(37, 43, 47)");
    await expect(calendar.locator(":focus")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(calendar).toHaveCount(0);
    await expect(opener).toBeFocused();
    await date.fill("2026-06-99");
    const apply = form.locator('button[type="submit"]');
    await apply.press("Enter");
    await expect(form.getByRole("alert")).toHaveText(
      language === "ar" ? "أدخل تاريخًا صالحًا" : "Enter a valid date"
    );
    await expect(date).toBeFocused();
    await date.fill("2026-06-11");
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Result")).toHaveText("not executed");
    await apply.press("Enter");
    await expect(page.getByLabel("Result")).toHaveText("2026-06-11");
    await expect(trigger).toBeFocused();
  });
}
