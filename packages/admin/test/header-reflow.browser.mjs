/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise header and native drawer geometry in Chromium. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("header-reflow-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const direction of ["ltr", "rtl"]) {
  for (const width of [320, 800, 1120]) {
    test(`header fits a constrained parent at ${width}px (${direction})`, async (context) => {
      const page = await fixture.browser.newPage({
        reducedMotion: "reduce",
        viewport: { height: 1100, width },
      });
      context.after(() => page.close());
      await page.goto(`${fixture.url}?dir=${direction}`);
      const refresh = page.getByRole("button", { name: "Refresh records" });
      await refresh.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("alert")).toBeVisible();
      const geometry = await page.locator("header").evaluate((header) => {
        const title = header.querySelector("strong");
        const main = document.querySelector("main");
        const lastTool = header.querySelector("button:last-child");
        return {
          contained: header.scrollWidth === header.clientWidth,
          grown: header.getBoundingClientRect().height > 96,
          mainBelow:
            main.getBoundingClientRect().top >=
            header.getBoundingClientRect().bottom,
          titleWidth: title.getBoundingClientRect().width,
          toolsBelow:
            lastTool.getBoundingClientRect().top >=
            title.getBoundingClientRect().bottom,
        };
      });
      assert.ok(
        geometry.contained &&
          geometry.grown &&
          geometry.mainBelow &&
          geometry.toolsBelow &&
          geometry.titleWidth > 0,
        JSON.stringify(geometry)
      );
      await expect(refresh).toBeFocused();
      if (width === 800) {
        await page
          .getByRole("button", { name: "Open navigation" })
          .press("Enter");
        const navigation = page.getByRole("navigation");
        await expect(navigation).toBeVisible();
        await expect
          .poll(() =>
            navigation.evaluate((nav) =>
              Math.abs(
                nav.getBoundingClientRect().top -
                  document.querySelector("header").getBoundingClientRect()
                    .bottom
              )
            )
          )
          .toBeLessThan(1);
      }
    });
  }
}
