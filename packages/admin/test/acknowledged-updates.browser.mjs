/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native public-entrypoint acknowledged-update browser matrix. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("acknowledged-updates-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    test(`acknowledged update ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(
        `${new URL(fixture.url).origin}/documents/1/edit?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}`
      );
      const title = page.getByRole("textbox", { exact: true, name: "Title" });
      await expect(title).toHaveValue("Stored title");
      const labels = await page.evaluate(
        () => window.acknowledgedUpdates.labels
      );
      await title.fill("First update");
      await page
        .getByRole("button", { exact: true, name: labels.save })
        .focus();
      await page.keyboard.press("Enter");
      await expect
        .poll(() => new URL(page.url()).pathname)
        .toBe("/documents/1");
      await expect(
        page.getByRole("heading", {
          exact: true,
          name: "First update (server)",
        })
      ).toBeVisible();
      assert.equal(
        await page.evaluate(() => window.acknowledgedUpdates.writes()),
        1
      );
      await page.evaluate(() => window.acknowledgedUpdates.edit());
      await expect(title).toHaveValue("First update (server)");
      await title.fill("Second update");
      await page.evaluate(() => window.acknowledgedUpdates.fail());
      await page
        .getByRole("button", { exact: true, name: labels.save })
        .focus();
      await page.keyboard.press("Enter");
      const retry = page
        .getByRole("alert")
        .locator("..")
        .getByRole("button", { exact: true, name: labels.retry });
      await expect(retry).toBeVisible();
      await expect(
        page.getByText("Private read diagnostic", { exact: true })
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { exact: true, name: labels.save })
      ).toHaveCount(0);
      const reads = await page.evaluate(() =>
        window.acknowledgedUpdates.reads()
      );
      await retry.focus();
      await page.keyboard.press("Enter");
      await expect
        .poll(() => page.evaluate(() => window.acknowledgedUpdates.reads()))
        .toBeGreaterThan(reads);
      await expect(retry).toBeVisible();
      assert.equal(
        await page.evaluate(() => window.acknowledgedUpdates.writes()),
        2
      );
      await page.screenshot({
        path: `${fixture.artifacts}/acknowledged-${theme}-${direction}.png`,
      });
      await page.evaluate(() => window.acknowledgedUpdates.recover());
      await retry.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", {
          exact: true,
          name: "Second update (server)",
        })
      ).toBeVisible();
      assert.equal(
        await page.evaluate(() => window.acknowledgedUpdates.writes()),
        2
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
