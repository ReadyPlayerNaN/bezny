/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise shipped tab focus, local overflow and hidden panels. */
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "./component-browser-server.mjs";

const fixture = await startComponentBrowser("tabs-browser");
test.after(fixture.close);

test("tabs and their panels keep keyboard focus visible in forced colors", async (context) => {
  const page = await fixture.browser.newPage({ forcedColors: "active" });
  context.after(() => page.close());
  await page.goto(fixture.url);
  await page.keyboard.press("Tab");
  const activeTab = page.getByRole("tab", { name: "English content" });
  await expect(activeTab).toBeFocused();
  await expect(activeTab).toHaveCSS("outline-style", "auto");
  await expect(activeTab).toHaveCSS("text-decoration-line", "underline");
  await expect(page.getByRole("tab", { name: "Czech content" })).toHaveCSS(
    "text-decoration-line",
    "none"
  );
  await page.keyboard.press("Tab");
  const panel = page.getByRole("tabpanel", { name: "English content" });
  await expect(panel).toBeFocused();
  await expect(panel).toHaveCSS("outline-style", "auto");
});

for (const orientation of ["horizontal", "vertical"]) {
  test(`long RTL labels wrap without obscuring focused ${orientation} tabs`, async (context) => {
    const page = await fixture.browser.newPage({
      forcedColors: "active",
      viewport: { height: 720, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?dir=rtl&long&${orientation}`);
    await page.locator("html").evaluate((html) => {
      html.style.fontSize = "200%";
    });
    await page.keyboard.press("Tab");
    const first = page.getByRole("tab", {
      name: "TranslatedTabLabel".repeat(12),
    });
    await expect(first).toBeFocused();
    await expect(first).toHaveCSS("outline-style", "auto");
    const geometry = await first.evaluate((tab) => {
      const bounds = tab.getBoundingClientRect();
      const list = tab.closest('[role="tablist"]');
      const range = document.createRange();
      range.selectNodeContents(tab);
      const lines = [...range.getClientRects()];
      return {
        fits:
          bounds.left >= 0 &&
          bounds.right <= innerWidth &&
          lines.length > 1 &&
          lines.every(
            (line) =>
              line.left >= bounds.left - 1 && line.right <= bounds.right + 1
          ),
        overflow: list?.scrollWidth !== list?.clientWidth,
      };
    });
    assert.ok(geometry.fits);
    assert.equal(geometry.overflow, orientation === "horizontal");
    await page.keyboard.press("End");
    const last = page.getByRole("tab", { name: "Other language content" });
    await expect(last).toBeFocused();
    await expect(first).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(last).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Home");
    await expect(first).toBeFocused();
  });
}

for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    test(`tabs ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        reducedMotion: "reduce",
        viewport: { height: 700, width: 390 },
      });
      context.after(async () => {
        await page.close();
      });
      await page.goto(`${fixture.url}?dir=${direction}`);
      await page.evaluate(
        ({ mode, dir }) => {
          document.documentElement.className = `bezny-${mode}`;
          document.documentElement.dir = dir;
        },
        { dir: direction, mode: theme }
      );
      const english = page.getByRole("tab", { name: "English content" });
      const czech = page.getByRole("tab", { name: "Czech content" });
      const input = page.getByRole("textbox", { name: "English draft" });
      await input.fill("Local draft");
      await english.focus();
      await page.keyboard.press(
        direction === "rtl" ? "ArrowLeft" : "ArrowRight"
      );
      await expect(czech).toBeFocused();
      await expect(czech).toHaveAttribute("aria-selected", "true");
      await expect(input).toBeHidden();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("tabpanel", { name: "Czech content" })
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("button", { name: "Translate" })
      ).toBeFocused();
      await czech.focus();
      await page.keyboard.press("End");
      await expect(
        page.getByRole("tab", { name: "Other language content" })
      ).toBeFocused();
      await page.keyboard.press("Home");
      await expect(english).toBeFocused();
      await expect(input).toHaveValue("Local draft");
      await expect(input).toBeVisible();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      );
      await page.screenshot({
        fullPage: true,
        path: path.join(fixture.artifacts, `${theme}-${direction}.png`),
      });
    });
  }
}
