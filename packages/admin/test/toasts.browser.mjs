/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Check native focus and computed styles in Chromium. */
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("toasts-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

const ringClearance = (toast) =>
  toast.evaluate((element) => {
    const item = element.getBoundingClientRect();
    const clip = element.closest("ol").getBoundingClientRect();
    return Math.min(item.top - clip.top, clip.bottom - item.bottom);
  });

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
      await expect.poll(() => ringClearance(fourth)).toBeGreaterThanOrEqual(3);
      await (forcedColors === "active"
        ? expect(fourth).toHaveCSS("outline-style", "auto")
        : expect(fourth).not.toHaveCSS("box-shadow", idleShadow));
      await page.keyboard.press("Tab");
      await expect(close).toBeFocused();
      await expect(close).toBeInViewport({ ratio: 1 });
      await (forcedColors === "active"
        ? expect(close).toHaveCSS("outline-style", "auto")
        : expect(close).not.toHaveCSS("box-shadow", "none"));
      const first = viewport.locator("li").filter({ hasText: "First" });
      for (const name of ["Third", "Second", "First"]) {
        const toast = viewport.locator("li").filter({ hasText: name });
        // oxlint-disable-next-line eslint/no-await-in-loop -- Tab traversal is sequential.
        await page.keyboard.press("Tab");
        // oxlint-disable-next-line eslint/no-await-in-loop -- Check this focus stop before advancing.
        await expect(toast).toBeFocused();
        // oxlint-disable-next-line eslint/no-await-in-loop -- Tab traversal is sequential.
        await page.keyboard.press("Tab");
      }
      await expect(
        first.getByRole("button", { name: "Dismiss" })
      ).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(first).toBeFocused();
      await expect.poll(() => ringClearance(first)).toBeGreaterThanOrEqual(3);
      for (let step = 0; step < 6; step += 1) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- Reverse traversal is sequential.
        await page.keyboard.press("Shift+Tab");
      }
      await expect(fourth).toBeFocused();
      await expect.poll(() => ringClearance(fourth)).toBeGreaterThanOrEqual(3);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(fourth).toHaveCount(0);
      await expect(viewport).toBeFocused();
      await expect(viewport).toHaveCSS(
        "outline-style",
        forcedColors === "active" ? "auto" : "solid"
      );
    });

    test(`oversized toast retains inset focus and readable content in ${direction}, forced colors ${forcedColors}`, async (context) => {
      const page = await fixture.browser.newPage({
        forcedColors,
        reducedMotion: "reduce",
        viewport: { height: 200, width: 320 },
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
      await page.keyboard.press("F8");
      await page.keyboard.press("Tab");
      await expect(fourth).toBeFocused();
      await expect
        .poll(() =>
          fourth.evaluate((element) => {
            const item = element.getBoundingClientRect();
            const clip = element.parentElement.getBoundingClientRect();
            const style = getComputedStyle(element);
            return (
              item.height > clip.height &&
              item.left > clip.left &&
              item.right < clip.right &&
              Number(style.outlineOffset.replace("px", "")) < 0
            );
          })
        )
        .toBe(true);
      await expect(fourth).toHaveCSS(
        "outline-style",
        forcedColors === "active" ? "auto" : "solid"
      );
      await page.keyboard.press("End");
      await expect(close).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() =>
          viewport.evaluate(
            (element) =>
              element.scrollHeight - element.clientHeight - element.scrollTop
          )
        )
        .toBeLessThan(1);
      const title = fourth.getByText("Fourth", { exact: true });
      for (let step = 0; step < 8; step += 1) {
        // oxlint-disable-next-line eslint/no-await-in-loop -- Check each native scroll increment without skipping the title.
        if ((await ringClearance(title)) >= 0) {
          break;
        }
        // oxlint-disable-next-line eslint/no-await-in-loop -- Record the scroll position before this key.
        const previous = await viewport.evaluate(
          (element) => element.scrollTop
        );
        // oxlint-disable-next-line eslint/no-await-in-loop -- Arrow keys scroll in sequence.
        await page.keyboard.press("ArrowUp");
        // oxlint-disable-next-line eslint/no-await-in-loop -- Wait for the native scroll increment before measuring.
        await expect
          .poll(() => viewport.evaluate((element) => element.scrollTop))
          .toBeLessThanOrEqual(previous - 35);
      }
      await expect(title).toBeInViewport({ ratio: 1 });
      await expect(fourth).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(close).toBeFocused();
      await expect(close).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Enter");
      await expect(fourth).toHaveCount(0);
      await expect(viewport).toBeFocused();
    });
  }
}
