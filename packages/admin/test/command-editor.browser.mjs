/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise real native input validity in Chromium. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("command-editor-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const language of ["en", "ar"]) {
  test(`optional command number distinguishes malformed input from empty (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      viewport: { height: 350, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?language=${language}`);
    const trigger = page.locator("#command-palette-trigger");
    await trigger.press("Enter");
    await expect(
      page.getByRole("option", { name: "Optional quantity" })
    ).toBeVisible();
    await page.keyboard.press("Enter");
    const number = page.getByRole("spinbutton", { name: "Quantity" });
    await expect(number).toBeFocused();
    await page.keyboard.type("e");
    assert.ok(
      await number.evaluate(
        (input) => input.value === "" && input.validity.badInput
      )
    );
    await page.keyboard.press("Enter");
    const feedback = page.getByRole("alert");
    await expect(feedback).toBeVisible();
    const feedbackId = await feedback.getAttribute("id");
    await expect(number).toHaveAttribute("aria-describedby", feedbackId);
    await expect(number).toBeFocused();
    await expect(page.getByLabel("Result")).toHaveText("not executed");
    await page.keyboard.press("Backspace");
    assert.ok(
      await number.evaluate(
        (input) => input.value === "" && !input.validity.badInput
      )
    );
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Result")).toHaveText('""');
    await expect(trigger).toBeFocused();
  });
}
