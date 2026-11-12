/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native built-public-entrypoint focus matrix. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("action-return-focus-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const mode of ["success", "recovery", "revoked"]) {
      test(`action return focus ${theme} ${direction} ${mode}`, async (context) => {
        const page = await fixture.browser.newPage({
          viewport: { height: 844, width: 390 },
        });
        context.after(() => page.close());
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(
          `${new URL(fixture.url).origin}/records?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}&mode=${mode}`
        );
        const trigger = page.getByRole("button", {
          exact: true,
          name: "Action for alpha",
        });
        await trigger.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog");
        const submit = dialog.getByRole("button", { exact: true, name: "Run" });
        await submit.focus();
        await page.keyboard.press("Enter");
        await expect
          .poll(() =>
            page.evaluate(() => window.actionReturnFocus.state().reads)
          )
          .toBe(2);
        await expect
          .poll(() =>
            page.evaluate(
              () => window.actionReturnFocus.state().originalConnected
            )
          )
          .toBe(true);
        assert.equal(
          await page.evaluate(
            () => window.actionReturnFocus.state().resolutions
          ),
          0
        );
        const labels = await page.evaluate(
          () => window.actionReturnFocus.labels
        );
        if (mode === "revoked") {
          await page.evaluate(() => window.actionReturnFocus.reconnect());
          await expect(dialog).toHaveCount(0);
          await page.evaluate(() => window.actionReturnFocus.resolve());
          await expect(trigger).toBeVisible();
          await page.evaluate(async () => {
            const settled = Promise.withResolvers();
            requestAnimationFrame(() => requestAnimationFrame(settled.resolve));
            await settled.promise;
          });
          assert.equal(
            await page.evaluate(
              () => window.actionReturnFocus.state().resolutions
            ),
            0
          );
          await expect(trigger).not.toBeFocused();
        } else {
          await page.evaluate(() => window.actionReturnFocus.resolve());
          if (mode === "recovery") {
            const retry = dialog.getByRole("button", {
              exact: true,
              name: labels.retry,
            });
            await retry.focus();
            await page.keyboard.press("Enter");
          }
          await expect(
            dialog.getByText("Completed", { exact: true })
          ).toBeVisible();
          await expect(page.locator("#row-alpha")).toHaveCount(1);
          assert.equal(
            await page.evaluate(
              () => window.actionReturnFocus.state().originalConnected
            ),
            false
          );
          const cancel = dialog.getByRole("button", {
            exact: true,
            name: labels.cancel,
          });
          await cancel.focus();
          await page.keyboard.press("Enter");
          await expect(dialog).toHaveCount(0);
          await expect(trigger).toBeFocused();
          assert.equal(
            await page.evaluate(
              () => window.actionReturnFocus.state().resolutions
            ),
            1
          );
          if (mode === "success") {
            await page.screenshot({
              path: `${fixture.artifacts}/focus-${theme}-${direction}.png`,
            });
          }
        }
        assert.equal(
          await page.evaluate(() => window.actionReturnFocus.state().writes),
          1
        );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          ),
          true
        );
        assert.deepEqual(errors, []);
      });
    }
  }
}
