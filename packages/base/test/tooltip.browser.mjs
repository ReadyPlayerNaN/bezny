/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Test built Tooltip CSS and native focus in Chromium. */
import assert from "node:assert/strict";
import test from "node:test";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "./component-browser-server.mjs";

const fixture = await startComponentBrowser("tooltip-browser");
test.after(fixture.close);

test("force-mounted tooltip can open on keyboard focus and reopen after Escape", async (context) => {
  const page = await fixture.browser.newPage();
  context.after(() => page.close());
  await page.goto(`${fixture.url}?interactive`);
  const trigger = page.getByRole("button", { name: "Pinned trigger" });
  const panel = page.getByTestId("pinned");
  await expect(panel).toBeHidden();
  await trigger.focus();
  await expect(panel).toBeVisible();
  await expect(trigger).toHaveAccessibleDescription("Hidden pinned content");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(panel).toHaveCount(1);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(panel).toBeVisible();
});

for (const direction of ["ltr", "rtl"]) {
  test(`tooltip containment and closed presence (${direction})`, async (context) => {
    const page = await fixture.browser.newPage({
      forcedColors: "active",
      viewport: { height: 760, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?dir=${direction}`);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    const pinned = page.getByTestId("pinned");
    await expect(pinned).toHaveAttribute("data-state", "closed");
    await expect(pinned).toBeHidden();
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    const trigger = page.getByRole("button", { name: "Details" });
    await trigger.focus();
    const panel = page.getByTestId("panel");
    await expect(panel).toBeVisible();
    const measurements = await panel.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const panelStyle = getComputedStyle(element);
      const arrowStyle = getComputedStyle(element.querySelector("svg"));
      return {
        border: panelStyle.borderTopColor,
        fill: arrowStyle.fill,
        left: rect.left,
        panel: panelStyle.backgroundColor,
        right: rect.right,
        stroke: arrowStyle.stroke,
        width: innerWidth,
      };
    });
    assert.ok(
      measurements.left >= 0 && measurements.right <= measurements.width
    );
    assert.equal(measurements.fill, measurements.panel);
    assert.equal(measurements.stroke, measurements.border);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(trigger).toBeFocused();
    const icon = page.locator('svg[aria-label="Icon details"]');
    await icon.focus();
    const iconTooltip = page.getByRole("tooltip");
    await expect(iconTooltip).toHaveText("Icon details");
    const scope = await iconTooltip.evaluate((element) => ({
      direction: getComputedStyle(element).direction,
      themed: Boolean(element.closest(".bezny-dark")),
    }));
    assert.deepEqual(scope, { direction, themed: true });
  });
}
