/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native built-public-entrypoint read-recovery browser matrix. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("action-read-recovery-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const outcome of ["partial", "full", "cancel"]) {
      test(`action read recovery ${theme} ${direction} ${outcome}`, async (context) => {
        const page = await fixture.browser.newPage({
          viewport: { height: 844, width: 390 },
        });
        context.after(() => page.close());
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(
          `${new URL(fixture.url).origin}/queues?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}&mode=${outcome}`
        );
        await expect(page.getByText("Alpha", { exact: true })).toBeVisible();
        await page.evaluate(() => window.actionReadRecovery.select());
        const labels = await page.evaluate(
          () => window.actionReadRecovery.labels
        );
        const trigger = page.getByRole("button", {
          exact: true,
          name: "Group action",
        });
        await trigger.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog");
        const draft = dialog.getByRole("textbox", {
          exact: true,
          name: "Reason",
        });
        await draft.fill("Retained draft");
        const submit = dialog.getByRole("button", {
          exact: true,
          name: "Pause queues",
        });
        await submit.focus();
        await page.keyboard.press("Enter");
        await expect(
          dialog.getByText(labels.error, { exact: true })
        ).toBeVisible();
        await expect(
          dialog.getByText(
            outcome === "full" ? "All queues paused" : "Beta needs retry",
            { exact: true }
          )
        ).toBeVisible();
        const retry = dialog.getByRole("button", {
          exact: true,
          name: labels.retry,
        });
        await retry.focus();
        await page.keyboard.press("Enter");
        await expect
          .poll(() => page.evaluate(() => window.actionReadRecovery.reads()))
          .toBe(3);
        await expect(retry).toBeEnabled();
        await expect(retry).toBeFocused();
        await expect(draft).toHaveValue("Retained draft");
        assert.equal(
          await page.evaluate(() => window.actionReadRecovery.writes().length),
          1
        );
        if (outcome === "partial") {
          await expect(dialog).toHaveCSS("opacity", "1");
          await page.screenshot({
            path: `${fixture.artifacts}/recovery-${theme}-${direction}.png`,
          });
        }
        await page.evaluate(() => window.actionReadRecovery.hold());
        await page.keyboard.press("Enter");
        await expect(retry).toBeDisabled();
        await expect(retry).toHaveAttribute("aria-busy", "true");
        await expect(
          dialog.getByRole("button", {
            exact: true,
            name:
              outcome === "cancel" || outcome === "partial"
                ? labels.cancel
                : labels.done,
          })
        ).toBeDisabled();
        await expect(draft).toBeDisabled();
        if (outcome === "cancel") {
          await page.keyboard.press("Escape");
          await expect(dialog).toBeVisible();
          await page.evaluate(() => window.actionReadRecovery.resolve());
          await expect(retry).toHaveCount(0);
          await expect(
            dialog.getByRole("button", { exact: true, name: labels.cancel })
          ).toBeEnabled();
          await page.keyboard.press("Escape");
          await expect(dialog).toHaveCount(0);
          await expect(trigger).toBeFocused();
          await expect(page.getByText("Alpha", { exact: true })).toBeVisible();
          await expect(dialog).toHaveCount(0);
        } else {
          await page.evaluate(() => window.actionReadRecovery.resolve());
          await expect(retry).toHaveCount(0);
          if (outcome === "partial") {
            await expect(submit).toBeEnabled();
            await expect(submit).toBeFocused();
            await expect(draft).toHaveValue("Retained draft");
            await page.keyboard.press("Enter");
            await expect(
              dialog.getByText("Completed", { exact: true })
            ).toBeVisible();
            assert.deepEqual(
              await page.evaluate(() => window.actionReadRecovery.writes()),
              [
                { ids: ["a", "b"], values: { reason: "Retained draft" } },
                { ids: ["b"], values: { reason: "Retained draft" } },
              ]
            );
          } else {
            await expect(submit).toHaveCount(0);
            await expect(
              dialog.getByRole("button", { exact: true, name: labels.done })
            ).toBeFocused();
            assert.equal(
              await page.evaluate(
                () => window.actionReadRecovery.writes().length
              ),
              1
            );
          }
          await page.keyboard.press("Escape");
        }
        await expect(trigger).toBeFocused();
        assert.deepEqual(
          await page.evaluate(() => window.actionReadRecovery.selection()),
          ["other"]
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
