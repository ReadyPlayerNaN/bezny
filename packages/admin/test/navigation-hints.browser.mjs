/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each, eslint/no-await-in-loop -- Exercise sequential native keyboard pagination in Chromium. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("navigation-hints-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const direction of ["ltr", "rtl"]) {
  for (const enlarged of [false, true]) {
    test(`dense hint pages are readable and actionable (${direction}, enlarged: ${enlarged})`, async (context) => {
      const page = await fixture.browser.newPage({
        forcedColors: enlarged ? "active" : "none",
        viewport: { height: 200, width: 240 },
      });
      context.after(() => page.close());
      await page.goto(
        `${fixture.url}?dir=${direction}${enlarged ? "&enlarged" : ""}`
      );
      await page.getByRole("button", { name: "Action 144" }).press("f");
      const pager = page.locator("[data-bezny-hint-pager]");
      await expect(pager).toBeVisible();
      const label = await pager.textContent();
      const count = Number(label.split(" / ")[1].split(" ")[0]);
      assert.ok(count > 1);
      const badges = page.locator("[data-bezny-hint-code]:visible");
      const exposed = new Set();
      for (let index = 1; index <= count; index += 1) {
        await expect(pager).toHaveText(`${index} / ${count} · PgUp / PgDn`);
        const layout = await badges.evaluateAll((nodes) => {
          const rects = nodes.map((node) => node.getBoundingClientRect());
          const header = document
            .querySelector("[data-bezny-hint-pager]")
            .getBoundingClientRect();
          return {
            codes: nodes.map((node) => node.dataset.beznyHintCode),
            contained: rects.every(
              (rect) =>
                rect.left >= 0 &&
                rect.right <= innerWidth &&
                rect.top >= header.bottom &&
                rect.bottom <= innerHeight
            ),
            overlapping: rects.some((a, i) =>
              rects
                .slice(i + 1)
                .some(
                  (b) =>
                    a.left < b.right &&
                    b.left < a.right &&
                    a.top < b.bottom &&
                    b.top < a.bottom
                )
            ),
          };
        });
        assert.ok(
          layout.contained && !layout.overlapping && layout.codes.length > 0
        );
        for (const code of layout.codes) {
          assert.ok(!exposed.has(code));
          exposed.add(code);
        }
        if (index < count) {
          await page.keyboard.press("PageDown");
        }
      }
      assert.equal(
        exposed.size,
        await page.locator("[data-bezny-hint-code]").count()
      );
      await page.keyboard.press("PageUp");
      await expect(pager).toHaveText(`${count - 1} / ${count} · PgUp / PgDn`);
      const code = await badges.first().getAttribute("data-bezny-hint-code");
      assert.ok(code);
      for (const letter of code) {
        await page.keyboard.press(letter);
      }
      await expect(page.getByLabel("Selection")).toHaveText(/^Action \d+$/u);
      await expect(pager).toHaveCount(0);
    });
  }
}
