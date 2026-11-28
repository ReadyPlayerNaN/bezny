/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Check native focus and computed styles in Chromium. */
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("toasts-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const direction of ["ltr", "rtl"]) {
  for (const forcedColors of ["none", "active"]) {
    test(`toast keyboard focus remains visible in ${direction}, forced colors ${forcedColors}`, async (context) => {
      const page = await fixture.browser.newPage({
        colorScheme: "light",
        forcedColors,
        viewport: { height: 420, width: 320 },
      });
      context.after(() => page.close());
      await page.goto(`${fixture.url}?dir=${direction}`);
      await page
        .getByRole("button", { name: "Publish notices" })
        .press("Enter");
      const viewport = page
        .getByRole("region", { name: /Notifications/u })
        .locator("ol");
      const fourth = viewport.locator("li").filter({ hasText: "Fourth" });
      const close = fourth.getByRole("button", { name: "Dismiss" });
      const idleShadow = await fourth.evaluate(
        (element) => getComputedStyle(element).boxShadow
      );
      await page.keyboard.press("F8");
      await expect(viewport).toBeFocused();
      await expect(viewport).toHaveCSS(
        "outline-style",
        forcedColors === "active" ? "auto" : "solid"
      );
      await expect
        .poll(() =>
          viewport.evaluate((element) =>
            Number(getComputedStyle(element).outlineOffset.replace("px", ""))
          )
        )
        .toBeLessThan(0);
      await page.keyboard.press("Tab");
      await expect(fourth).toBeFocused();
      await (forcedColors === "active"
        ? expect(fourth).toHaveCSS("outline-style", "auto")
        : expect(fourth).not.toHaveCSS("box-shadow", idleShadow));
      await page.keyboard.press("Tab");
      await expect(close).toBeFocused();
      await expect(close).toBeInViewport({ ratio: 1 });
      await (forcedColors === "active"
        ? expect(close).toHaveCSS("outline-style", "auto")
        : expect(close).not.toHaveCSS("box-shadow", "none"));
      await page.keyboard.press("Enter");
      await expect(fourth).toHaveCount(0);
      await expect(viewport).toBeFocused();
      await expect(viewport).toHaveCSS(
        "outline-style",
        forcedColors === "active" ? "auto" : "solid"
      );
    });
  }
}
