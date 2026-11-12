/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Built public-entrypoint browser matrix. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser(
  "native-action-return-focus-browser",
  { root: fileURLToPath(new URL("..", import.meta.url)), spa: true }
);
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const mode of [
      "success",
      "recovery",
      "revoked",
      "cancel",
      "replacement",
    ]) {
      for (const view of ["detail", "row", "selection"]) {
        test(`native action focus ${view} ${theme} ${direction} ${mode}`, async (context) => {
          const page = await fixture.browser.newPage({
            viewport: { height: 844, width: 390 },
          });
          context.after(() => page.close());
          const errors = [];
          page.on("pageerror", (error) => errors.push(error.message));
          await page.goto(
            `${new URL(fixture.url).origin}/records${view === "detail" ? "/alpha" : ""}?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}&mode=${mode}&view=${view}`
          );
          const labels = await page.evaluate(
            () => window.nativeActionFocus.labels
          );
          const trigger =
            view === "detail"
              ? page.getByRole("button", { exact: true, name: labels.actions })
              : page.getByRole("group", { exact: true, name: labels.row });
          await expect(trigger).toBeVisible();
          if (view === "selection") {
            await page.evaluate(() => window.nativeActionFocus.select());
          }
          await trigger.focus();
          const original = await trigger.elementHandle();
          await page.keyboard.press(view === "detail" ? "Enter" : "Shift+F10");
          await page
            .getByRole("menuitem", { exact: true, name: "Run" })
            .press("Enter");
          const dialog = page.getByRole("dialog");
          await expect(
            dialog.getByRole("textbox", { name: "Note" })
          ).toHaveValue("Draft");
          if (mode === "cancel") {
            await page.keyboard.press("Escape");
            await expect(dialog).toHaveCount(0);
            await expect(trigger).toBeFocused();
            assert.equal(
              await page.evaluate(
                () => window.nativeActionFocus.state().writes
              ),
              0
            );
          } else {
            await dialog
              .getByRole("button", { exact: true, name: "Run" })
              .press("Enter");
            await expect
              .poll(() =>
                page.evaluate(() => window.nativeActionFocus.state().reads)
              )
              .toBe(2);
            await expect
              .poll(() => original.evaluate((element) => element.isConnected))
              .toBe(true);
            if (mode === "revoked") {
              await page.evaluate(() => window.nativeActionFocus.reconnect());
              await expect(dialog).toHaveCount(0);
              await page.evaluate(() => window.nativeActionFocus.resolve());
              await expect(trigger).toBeVisible();
              await page.evaluate(async () => {
                const settled = Promise.withResolvers();
                requestAnimationFrame(() =>
                  requestAnimationFrame(settled.resolve)
                );
                await settled.promise;
              });
              await expect(trigger).not.toBeFocused();
              assert.equal(
                await original.evaluate((element) => element.isConnected),
                false
              );
            } else {
              if (mode === "recovery") {
                const retry = dialog.getByRole("button", {
                  exact: true,
                  name: labels.retry,
                });
                await retry.press("Enter");
                await expect
                  .poll(() =>
                    page.evaluate(() => window.nativeActionFocus.state().reads)
                  )
                  .toBe(3);
                await expect(retry).toBeEnabled();
                await page.evaluate(() => window.nativeActionFocus.resolve());
                await retry.press("Enter");
                await expect(retry).toHaveCount(0);
              } else {
                await page.evaluate(() => window.nativeActionFocus.resolve());
              }
              await expect(
                dialog.getByText("Completed", { exact: true })
              ).toBeVisible();
              assert.equal(
                await original.evaluate((element) => element.isConnected),
                mode !== "replacement"
              );
              await dialog
                .getByRole("button", { exact: true, name: labels.cancel })
                .press("Enter");
              await expect(dialog).toHaveCount(0);
              await expect(trigger).toBeFocused();
              assert.equal(
                await trigger.evaluate((element) =>
                  element.matches(":focus-visible")
                ),
                true
              );
              if (mode === "recovery") {
                await page.screenshot({
                  animations: "disabled",
                  path: `${fixture.artifacts}/native-focus-${view}-${theme}-${direction}.png`,
                });
              }
            }
            assert.equal(
              await page.evaluate(
                () => window.nativeActionFocus.state().writes
              ),
              1
            );
            assert.deepEqual(
              await page.evaluate(
                () => window.nativeActionFocus.state().targets
              ),
              [
                view === "selection"
                  ? ["alpha", "beta"]
                  : [view === "detail" ? "alpha" : "beta"],
              ]
            );
          }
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
}
