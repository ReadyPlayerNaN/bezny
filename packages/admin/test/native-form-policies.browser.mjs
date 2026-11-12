/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Serialized published-entrypoint native form acceptance. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("native-form-policies-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
const images = fileURLToPath(
  new URL("../../../.artifacts/native-form-policies-browser/", import.meta.url)
);
await mkdir(images, { recursive: true });
test.after(fixture.close);
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    const suffix = `?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}`;
    for (const view of ["create", "update"]) {
      for (const entrypoint of ["button", "palette"]) {
        test(`configured save ${theme} ${direction} ${view} ${entrypoint}`, async (context) => {
          const page = await fixture.browser.newPage({
            viewport: { height: 844, width: 390 },
          });
          context.after(() => page.close());
          const errors = [];
          page.on("pageerror", (error) => errors.push(error.message));
          const pathname =
            view === "create" ? "/documents/create" : "/documents/1/edit";
          await page.goto(`${new URL(fixture.url).origin}${pathname}${suffix}`);
          const title = page.getByRole("textbox", {
            exact: true,
            name: "Title",
          });
          await title.fill("");
          const labels = await page.evaluate(
            () => window.nativeFormPolicies.labels
          );
          const save = page.getByRole("button", {
            exact: true,
            name: labels.save,
          });
          const cancel = page.getByRole("button", {
            exact: true,
            name: labels.cancel,
          });
          await expect(title).toBeEnabled();
          await expect(save).toBeDisabled();
          await page
            .getByRole("button", { exact: true, name: labels.palette })
            .click();
          await expect(
            page.getByRole("option", { exact: true, name: labels.save })
          ).toHaveCount(0);
          await expect(
            page.getByRole("option", { exact: true, name: "Title" })
          ).toBeVisible();
          await page.keyboard.press("Escape");
          await title.fill("  Changed  ");
          await page.evaluate(() => window.nativeFormPolicies.holdWrite());
          if (entrypoint === "palette") {
            await page
              .getByRole("button", { exact: true, name: labels.palette })
              .click();
            await page
              .getByRole("option", { exact: true, name: labels.save })
              .click();
          } else {
            await page
              .getByRole("button", { exact: true, name: labels.save })
              .focus();
            await page.keyboard.press("Enter");
          }
          await expect(save).toHaveAttribute("aria-busy", "true");
          await expect(cancel).toBeDisabled();
          await expect(title).toBeDisabled();
          await page
            .getByRole("button", { exact: true, name: labels.palette })
            .click();
          await expect(
            page.getByRole("option", { exact: true, name: labels.save })
          ).toHaveCount(0);
          await expect(
            page.getByRole("option", { exact: true, name: labels.cancel })
          ).toHaveCount(0);
          await expect(
            page.getByRole("option", { exact: true, name: "Title" })
          ).toHaveCount(0);
          await page.keyboard.press("Escape");
          await expect(page.getByRole("dialog")).toHaveCount(0);
          await page.screenshot({
            path: `${images}/${theme}-${direction}-${view}-${entrypoint}-saving.png`,
          });
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth
            ),
            true
          );
          await page.evaluate(() => window.nativeFormPolicies.finishWrite());
          if (view === "create") {
            await expect
              .poll(() => new URL(page.url()).pathname)
              .toBe("/documents");
            await expect(
              page.getByRole("heading", { exact: true, name: "Documents" })
            ).toBeVisible();
          } else {
            await expect(title).toHaveValue("Changed");
            assert.equal(new URL(page.url()).pathname, pathname);
            await expect(
              page.getByRole("button", { exact: true, name: labels.save })
            ).toBeEnabled();
            await page.screenshot({
              path: `${images}/${theme}-${direction}-${entrypoint}-saved.png`,
            });
          }
          assert.deepEqual(
            await page.evaluate(() => window.nativeFormPolicies.writes()),
            [{ mode: view, values: { label: "  Changed  " } }]
          );
          assert.deepEqual(errors, []);
        });
      }
    }
    test(`acknowledged stay read recovery ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      await page.goto(
        `${new URL(fixture.url).origin}/documents/1/edit${suffix}`
      );
      const title = page.getByRole("textbox", { exact: true, name: "Title" });
      await title.fill("Committed");
      const labels = await page.evaluate(
        () => window.nativeFormPolicies.labels
      );
      await page.evaluate(() => window.nativeFormPolicies.failNextRead());
      await page
        .getByRole("button", { exact: true, name: labels.save })
        .click();
      const retry = page.getByRole("main").getByRole("button", {
        exact: true,
        name: labels.retry,
      });
      await expect(retry).toBeVisible();
      await expect(
        page.getByRole("button", { exact: true, name: labels.save })
      ).toBeDisabled();
      const writes = await page.evaluate(() =>
        window.nativeFormPolicies.writes()
      );
      assert.equal(writes.length, 1);
      await retry.click();
      await expect(title).toHaveValue("Committed");
      assert.equal(new URL(page.url()).pathname, "/documents/1/edit");
      assert.deepEqual(
        await page.evaluate(() => window.nativeFormPolicies.writes()),
        [{ mode: "update", values: { label: "Committed" } }]
      );
    });
    test(`delayed reload preserves focused editable draft ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      await page.goto(
        `${new URL(fixture.url).origin}/documents/1/edit${suffix}`
      );
      const title = page.getByRole("textbox", { exact: true, name: "Title" });
      await title.fill("Unfinished draft");
      const original = await title.elementHandle();
      const labels = await page.evaluate(
        () => window.nativeFormPolicies.labels
      );
      await page.evaluate(() => {
        window.nativeFormPolicies.holdRead();
        void window.nativeFormPolicies.refresh();
      });
      await expect(
        page.getByRole("region", { exact: true, name: "Documents" })
      ).toHaveAttribute("aria-busy", "true");
      await expect(title).toBeFocused();
      await expect(title).toBeEnabled();
      await expect(
        page.getByRole("button", { exact: true, name: labels.save })
      ).toBeDisabled();
      await title.press("End");
      await page.keyboard.type(" remains editable");
      await page.screenshot({
        path: `${images}/${theme}-${direction}-reload-pending.png`,
      });
      await page.evaluate(() => window.nativeFormPolicies.finishRead());
      await expect(
        page.getByRole("button", { exact: true, name: labels.save })
      ).toBeEnabled();
      await expect(title).toHaveValue("Unfinished draft remains editable");
      await expect(title).toBeFocused();
      assert.equal(
        await original.evaluate((element) => element.isConnected),
        true
      );
      assert.deepEqual(
        await page.evaluate(() => window.nativeFormPolicies.writes()),
        []
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        ),
        true
      );
    });
    test(`failed reload and keyboard retry retain draft without writes ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      await page.goto(
        `${new URL(fixture.url).origin}/documents/1/edit${suffix}`
      );
      const title = page.getByRole("textbox", { exact: true, name: "Title" });
      await title.fill("Retained after failure");
      const original = await title.elementHandle();
      const labels = await page.evaluate(
        () => window.nativeFormPolicies.labels
      );
      await page.evaluate(async () => {
        window.nativeFormPolicies.failNextRead();
        await window.nativeFormPolicies.refresh();
      });
      await expect(title).toBeFocused();
      await expect(title).toBeEnabled();
      await expect(
        page.getByRole("button", { exact: true, name: labels.save })
      ).toBeDisabled();
      const region = page.getByRole("region", {
        exact: true,
        name: "Documents",
      });
      await expect(region.getByRole("alert")).toBeVisible();
      await page.screenshot({
        path: `${images}/${theme}-${direction}-reload-error.png`,
      });
      await page
        .getByRole("button", { exact: true, name: labels.palette })
        .click();
      await expect(
        page.getByRole("option", { exact: true, name: labels.save })
      ).toHaveCount(0);
      await page.keyboard.press("Escape");
      const retry = region.getByRole("button", {
        exact: true,
        name: labels.retry,
      });
      await page.evaluate(() => window.nativeFormPolicies.holdRead());
      await retry.focus();
      await page.keyboard.press("Enter");
      await expect(retry).toHaveAttribute("aria-busy", "true");
      await page.evaluate(() => window.nativeFormPolicies.finishRead());
      await expect(retry).toHaveCount(0);
      await expect(region).toBeFocused();
      await expect(title).toHaveValue("Retained after failure");
      assert.equal(
        await original.evaluate((element) => element.isConnected),
        true
      );
      assert.deepEqual(
        await page.evaluate(() => window.nativeFormPolicies.writes()),
        []
      );
    });
    test(`authority loss discards the old draft ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      await page.goto(
        `${new URL(fixture.url).origin}/documents/1/edit${suffix}`
      );
      const title = page.getByRole("textbox", { exact: true, name: "Title" });
      await title.fill("Private draft");
      const original = await title.elementHandle();
      const labels = await page.evaluate(
        () => window.nativeFormPolicies.labels
      );
      await page.evaluate(async () => {
        window.nativeFormPolicies.loseAuthority();
        await window.nativeFormPolicies.refresh();
      });
      await expect(title).toHaveCount(0);
      assert.equal(
        await original.evaluate((element) => element.isConnected),
        false
      );
      await page
        .getByRole("region", { exact: true, name: "Documents" })
        .getByRole("button", { exact: true, name: labels.retry })
        .click();
      await expect(title).toHaveValue("Stored");
      assert.deepEqual(
        await page.evaluate(() => window.nativeFormPolicies.writes()),
        []
      );
    });
    test(`readiness retention and native Cancel ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        viewport: { height: 844, width: 390 },
      });
      context.after(() => page.close());
      await page.goto(
        `${new URL(fixture.url).origin}/documents/1/edit${suffix}`
      );
      const title = page.getByRole("textbox", { exact: true, name: "Title" });
      await title.fill("Unsaved draft");
      const labels = await page.evaluate(
        () => window.nativeFormPolicies.labels
      );
      await page.evaluate(() => window.nativeFormPolicies.setReady(false));
      await expect(title).toBeDisabled();
      await expect(title).toHaveValue("Unsaved draft");
      await expect(
        page.getByRole("button", { exact: true, name: labels.save })
      ).toBeDisabled();
      await page.screenshot({
        path: `${images}/${theme}-${direction}-pending.png`,
      });
      await page
        .getByRole("button", { exact: true, name: labels.palette })
        .click();
      await expect(
        page.getByRole("option", { exact: true, name: labels.save })
      ).toHaveCount(0);
      await expect(
        page.getByRole("option", { exact: true, name: labels.cancel })
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await page.evaluate(() => window.nativeFormPolicies.setReady(true));
      await expect(title).toBeEnabled();
      await expect(title).toHaveValue("Unsaved draft");
      await page.evaluate(() => window.nativeFormPolicies.setReady(false));
      await page
        .getByRole("button", { exact: true, name: labels.cancel })
        .focus();
      await page.keyboard.press("Enter");
      await expect.poll(() => new URL(page.url()).pathname).toBe("/documents");
      assert.deepEqual(
        await page.evaluate(() => window.nativeFormPolicies.writes()),
        []
      );
    });
  }
}
