/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native built-public-entrypoint authoritative-stream browser matrix. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("authoritative-stream-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const outcome of ["idle", "partial", "full"]) {
      test(`authoritative stream ${theme} ${direction} ${outcome}`, async (context) => {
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
        await page.evaluate(() => window.authoritativeStream.select());
        const labels = await page.evaluate(
          () => window.authoritativeStream.labels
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
        const partialState = () =>
          page.evaluate(() => {
            const stream = window.authoritativeStream;
            const ids = stream.writes().flatMap((write) => write.ids);
            const live = stream.selection();
            return {
              a: ids.filter((id) => id === "a").length,
              b: ids.filter((id) => id === "b").length,
              c: ids.filter((id) => id === "other").length,
              live_c: live?.length === 1 && live[0] === "other",
              retry: /Beta (?:still )?needs retry/u.test(
                document.body.textContent
              ),
            };
          });
        const partialTrace = [];
        const partialStep = async (action) =>
          partialTrace.push(
            JSON.stringify({
              ...(action ? { action, args: [] } : {}),
              state: await partialState(),
            })
          );
        if (outcome === "partial") {
          await partialStep();
        }
        if (outcome === "idle") {
          await page.evaluate(() => window.authoritativeStream.fail());
          await expect(submit).toBeDisabled();
          await dialog.locator("form").evaluate((form) => form.requestSubmit());
        } else {
          await submit.focus();
          await page.keyboard.press("Enter");
          await expect(
            dialog.getByText(
              outcome === "full" ? "All queues paused" : "Beta needs retry",
              { exact: true }
            )
          ).toBeVisible();
        }
        await expect(
          dialog.getByText(labels.error, { exact: true })
        ).toBeVisible();
        await expect(dialog.getByText("Private source diagnostic")).toHaveCount(
          0
        );
        assert.equal(
          await page.evaluate(() => window.authoritativeStream.reads()),
          1
        );
        assert.deepEqual(
          await page.evaluate(() => window.authoritativeStream.leases()),
          [{ aborted: true, closed: true }]
        );
        const retry = dialog.getByRole("button", {
          exact: true,
          name: labels.retry,
        });
        const observe = async () => ({
          ...(await page.evaluate(() => ({
            leases: window.authoritativeStream.leases().length,
            reads: window.authoritativeStream.reads(),
            writes: window.authoritativeStream.writes().length,
          }))),
          retry: await retry.isVisible(),
        });
        const trace = [JSON.stringify({ state: await observe() })];
        await retry.focus();
        await page.keyboard.press("Enter");
        await expect
          .poll(() =>
            page.evaluate(() => window.authoritativeStream.leases().length)
          )
          .toBe(2);
        await expect(retry).toBeEnabled();
        await expect(retry).toBeFocused();
        await expect(draft).toHaveValue("Retained draft");
        assert.equal(
          await page.evaluate(() => window.authoritativeStream.reads()),
          1
        );
        assert.equal(
          await page.evaluate(() => window.authoritativeStream.writes().length),
          outcome === "idle" ? 0 : 1
        );
        if (outcome === "partial") {
          await expect(dialog).toHaveCSS("opacity", "1");
          await partialStep("partial");
          await page.screenshot({
            path: `${fixture.artifacts}/authority-${theme}-${direction}.png`,
          });
        }
        trace.push(
          JSON.stringify({
            action: "failed_retry",
            args: [],
            state: await observe(),
          })
        );
        await page.evaluate(() => window.authoritativeStream.resolve());
        await page.keyboard.press("Enter");
        await expect(retry).toHaveCount(0);
        assert.equal(
          await page.evaluate(() => window.authoritativeStream.reads()),
          2
        );
        if (outcome === "full") {
          trace.push(
            JSON.stringify({
              action: "recover",
              args: [],
              state: await observe(),
            })
          );
          execFileSync(
            "pnpm",
            [
              "exec",
              "spock",
              "trace",
              "spec/full-action-recovery.spock",
              "-",
              "--max-hidden",
              "0",
              "--require-all-fields-every-state",
              "--require-all-actions",
            ],
            {
              cwd: fileURLToPath(new URL("../../../", import.meta.url)),
              input: trace.join("\n"),
            }
          );
          await expect(submit).toHaveCount(0);
          await expect(
            dialog.getByRole("button", { exact: true, name: labels.done })
          ).toBeFocused();
          assert.equal(
            await page.evaluate(
              () => window.authoritativeStream.writes().length
            ),
            1
          );
        } else {
          await expect(submit).toBeEnabled();
          await expect(submit).toBeFocused();
          await page.keyboard.press("Enter");
          if (outcome === "partial") {
            await expect(
              dialog.getByText("Beta still needs retry", { exact: true })
            ).toBeVisible();
            await partialStep("retry_failed");
            await submit.press("Enter");
          }
          await expect(
            dialog.getByText("Completed", { exact: true })
          ).toBeVisible();
          assert.deepEqual(
            await page.evaluate(() => window.authoritativeStream.writes()),
            outcome === "partial"
              ? [
                  { ids: ["a", "b"], values: { reason: "Retained draft" } },
                  { ids: ["b"], values: { reason: "Retained draft" } },
                  { ids: ["b"], values: { reason: "Retained draft" } },
                ]
              : [{ ids: ["a", "b"], values: { reason: "Retained draft" } }]
          );
        }
        if (outcome === "partial") {
          await partialStep("retry_ok");
          execFileSync(
            "pnpm",
            [
              "exec",
              "spock",
              "trace",
              "spec/partial-action-retry.spock",
              "-",
              "--max-hidden",
              "0",
              "--require-all-fields-every-state",
              "--require-all-actions",
            ],
            {
              cwd: fileURLToPath(new URL("../../../", import.meta.url)),
              input: partialTrace.join("\n"),
            }
          );
        }
        await page.keyboard.press("Escape");
        await expect(trigger).toBeFocused();
        assert.deepEqual(
          await page.evaluate(() => window.authoritativeStream.selection()),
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
