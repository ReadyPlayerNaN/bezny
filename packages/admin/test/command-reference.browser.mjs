/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise native keyboard interactions in Chromium. */
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("command-editor-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const language of ["en", "ar"]) {
  for (const multiple of [false, true]) {
    test(`command reference validates and scopes its popup (${language}, multiple=${multiple})`, async (context) => {
      const page = await fixture.browser.newPage({
        colorScheme: "light",
        viewport: { height: 350, width: 320 },
      });
      context.after(() => page.close());
      await page.goto(`${fixture.url}?language=${language}`);
      const trigger = page.locator("#command-palette-trigger");
      await trigger.press("Enter");
      await page
        .locator("[cmdk-input]")
        .fill(multiple ? "Set many references" : "Set one reference");
      await page.keyboard.press("Enter");
      const editor = page.getByRole("combobox", { name: "Reference" });
      await expect(editor).toBeFocused();
      const form = page.getByRole("dialog").locator("form");
      const apply = form.locator('button[type="submit"]');
      await apply.press("Enter");
      const feedback = form.getByRole("alert");
      await expect(feedback).toBeVisible();
      await expect(editor).toBeFocused();
      await expect(editor).toHaveAttribute(
        "aria-describedby",
        await feedback.getAttribute("id")
      );
      await editor.fill("Alpha");
      const option = form.getByRole("option", { name: "Alpha result" });
      await expect(option).toBeVisible();
      await expect(form.getByRole("listbox")).toHaveCSS(
        "direction",
        language === "ar" ? "rtl" : "ltr"
      );
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      await apply.press("Enter");
      await expect(page.getByLabel("Result")).toHaveText(
        multiple ? '["alpha"]' : "alpha"
      );
      await expect(trigger).toBeFocused();
    });
  }
}
