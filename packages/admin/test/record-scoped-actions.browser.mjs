/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native public-entrypoint managed-form browser matrix. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("record-scoped-actions-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    test(`record-scoped managed forms ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(
        `${new URL(fixture.url).origin}/documents/first?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}`
      );
      const labels = await page.evaluate(
        () => window.recordScopedActions.labels
      );
      const trigger = page.getByRole("button", {
        exact: true,
        name: "Open profile",
      });
      await expect(trigger).toBeEnabled();
      await trigger.focus();
      await page.keyboard.press("Enter");
      const dialog = page.getByRole("dialog");
      const name = dialog.getByRole("textbox", { exact: true, name: "Name" });
      await expect(name).toHaveValue("Alpha");
      await expect(dialog.getByLabel("Password", { exact: true })).toHaveValue(
        ""
      );
      await name.fill("Draft profile");
      await page.evaluate(() => window.recordScopedActions.refresh());
      await expect(name).toHaveValue("Draft profile");
      const submit = dialog.getByRole("button", {
        exact: true,
        name: "Edit document profile",
      });
      await submit.focus();
      await page.keyboard.press("Enter");
      await expect(
        dialog.getByText("Name rejected", { exact: true })
      ).toBeVisible();
      await expect(name).toBeFocused();
      await page.screenshot({
        path: `${fixture.artifacts}/profile-${theme}-${direction}.png`,
      });
      await page.evaluate(() => window.recordScopedActions.accept());
      await submit.focus();
      await page.keyboard.press("Enter");
      await expect(
        dialog.getByText("Profile saved.", { exact: true })
      ).toBeVisible();
      const retry = dialog.getByRole("button", {
        exact: true,
        name: labels.retry,
      });
      await expect(retry).toBeEnabled();
      await retry.focus();
      await page.keyboard.press("Enter");
      await expect(retry).toBeEnabled();
      assert.deepEqual(
        await page.evaluate(() => window.recordScopedActions.inspect()),
        { originalRevision: 1, projections: 1, reads: 4, writes: 1 }
      );
      await page.evaluate(() => window.recordScopedActions.recover());
      await retry.focus();
      await page.keyboard.press("Enter");
      await expect(retry).toHaveCount(0);
      await expect(name).toHaveValue("Draft profile");
      await dialog
        .getByRole("button", { exact: true, name: labels.cancel })
        .click();
      await expect(trigger).toBeFocused();
      await page.evaluate(() => window.recordScopedActions.disable());
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(name).toHaveValue("Draft profile");
      await expect(name).toBeDisabled();
      const reopened = await page.evaluate(() =>
        window.recordScopedActions.inspect()
      );
      assert.equal(reopened.projections, 2);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        ),
        true
      );
      await expect(
        page.getByText("Private write diagnostic", { exact: true })
      ).toHaveCount(0);
      assert.deepEqual(errors, []);
    });
  }
}
