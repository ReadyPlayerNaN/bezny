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
  for (const { enlarged, height } of [
    { enlarged: false, height: 200 },
    { enlarged: true, height: 200 },
    { enlarged: true, height: 85 },
  ]) {
    test(`dense hint pages are readable and actionable (${direction}, ${height}px, enlarged: ${enlarged})`, async (context) => {
      const page = await fixture.browser.newPage({
        forcedColors: enlarged ? "active" : "none",
        viewport: { height, width: 240 },
      });
      context.after(() => page.close());
      await page.goto(
        `${fixture.url}?dir=${direction}${enlarged ? "&enlarged" : ""}`
      );
      await page.getByRole("button", { name: "Action 144" }).press("f");
      const pager = page.locator("[data-bezny-hint-pager]");
      await expect(pager).toBeVisible();
      const label = await pager.textContent();
      const compact = !label.includes(" · ");
      const count = Number(
        label.replaceAll(" ", "").split("/")[1].match(/^\d+/u)[0]
      );
      const pageLabel = (index) =>
        compact
          ? `${index}/${count} PgUp PgDn`
          : `${index} / ${count} · PgUp / PgDn`;
      assert.ok(count > 1);
      const badges = page.locator("[data-bezny-hint-code]:visible");
      const exposed = new Set();
      const leaders = page.locator(
        "[data-bezny-hint-leader]:not([data-hidden])"
      );
      let leaderPage = 0;
      for (let index = 1; index <= count; index += 1) {
        await expect(pager).toHaveText(pageLabel(index));
        const layout = await badges.evaluateAll((nodes) => {
          const rects = nodes.map((node) => node.getBoundingClientRect());
          const controls = [
            ...document.querySelectorAll(".actions button"),
          ].filter((button) => {
            const rect = button.getBoundingClientRect();
            return rect.bottom > 1 && rect.top < innerHeight;
          });
          const allBadges = [
            ...document.querySelectorAll("[data-bezny-hint-code]"),
          ];
          const header = document
            .querySelector("[data-bezny-hint-pager]")
            .getBoundingClientRect();
          const associated = nodes.every((node, badgeIndex) => {
            const target = controls[allBadges.indexOf(node)];
            const anchor = target.getBoundingClientRect();
            const rect = rects[badgeIndex];
            if (
              rect.left === Math.max(0, anchor.left) &&
              rect.top === Math.max(0, anchor.top)
            ) {
              return true;
            }
            const point = document.querySelector(
              `[data-bezny-hint-leader="${node.dataset.beznyHintCode}"]:not([data-hidden]) circle`
            );
            if (!point) {
              return false;
            }
            const paint = getComputedStyle(point);
            const extent =
              Number(paint.r.replace(/px$/u, "")) +
              Number(paint.strokeWidth.replace(/px$/u, "")) / 2;
            const x = point.cx.baseVal.value;
            const y = point.cy.baseVal.value;
            const line = point.parentElement.querySelector("line");
            const endX = line.x2.baseVal.value;
            const endY = line.y2.baseVal.value;
            const clearCorridor = rects.every(
              (neighbor, neighborIndex) =>
                neighborIndex === badgeIndex ||
                Math.max(x, endX) + extent <= neighbor.left ||
                Math.min(x, endX) - extent >= neighbor.right ||
                Math.max(y, endY) + extent <= neighbor.top ||
                Math.min(y, endY) - extent >= neighbor.bottom
            );
            return (
              clearCorridor &&
              x - extent >= 0 &&
              x + extent <= innerWidth &&
              y - extent >= 0 &&
              y + extent <= innerHeight &&
              (y + extent <= header.top || y - extent >= header.bottom) &&
              (x + extent <= rect.left ||
                x - extent >= rect.right ||
                y + extent <= rect.top ||
                y - extent >= rect.bottom) &&
              target.contains(document.elementFromPoint(x, y))
            );
          });
          return {
            associated,
            codes: nodes.map((node) => node.dataset.beznyHintCode),
            contained: rects.every(
              (rect) =>
                rect.left >= 0 &&
                rect.right <= innerWidth &&
                rect.top >= 0 &&
                rect.bottom <= innerHeight &&
                (rect.top >= header.bottom || rect.bottom <= header.top)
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
          layout.associated &&
            layout.contained &&
            !layout.overlapping &&
            layout.codes.length > 0
        );
        if (await leaders.count()) {
          leaderPage = index;
        }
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
      assert.ok(
        leaderPage > 0,
        await page
          .locator("[data-bezny-hint-overlay] > svg")
          .evaluate((node) => node.outerHTML.slice(0, 800))
      );
      for (let index = count; index > leaderPage; index -= 1) {
        await page.keyboard.press("PageUp");
      }
      await expect(pager).toHaveText(pageLabel(leaderPage));
      const leader = leaders.first();
      await expect(leader).toBeVisible();
      const { code, target } = await leader.evaluate((node) => {
        const point = node.querySelector("circle");
        const hit = document.elementFromPoint(
          point.cx.baseVal.value,
          point.cy.baseVal.value
        );
        return {
          code: node.dataset.beznyHintLeader,
          target: hit?.closest("button")?.getAttribute("aria-label"),
        };
      });
      assert.ok(target);
      assert.ok(code);
      for (const letter of code) {
        await page.keyboard.press(letter);
      }
      await expect(page.getByLabel("Selection")).toHaveText(target);
      await expect(pager).toHaveCount(0);
    });
  }
}
