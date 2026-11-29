/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise shipped JSON controls and CSS in Chromium. */
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "./component-browser-server.mjs";

const { artifacts, browser, close, url } = await startComponentBrowser(
  "json-viewer-browser"
);
test.after(close);

for (const direction of ["ltr", "rtl"]) {
  test(`long mode labels and deep tree scrolling (${direction})`, async (context) => {
    const page = await browser.newPage({
      forcedColors: "active",
      reducedMotion: "reduce",
      viewport: { height: 900, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${url}?dir=${direction}&stress`);
    await page.locator("html").evaluate((element) => {
      element.style.fontSize = "200%";
    });
    const viewer = page.getByRole("region", { name: "Task payload" });
    const group = viewer.getByRole("radiogroup");
    const treeMode = group.getByRole("radio", { name: /^DlouhýStrom/u });
    const rawMode = group.getByRole("radio", { name: /^DlouhýRežimRaw/u });
    await treeMode.focus();
    await page.keyboard.press(direction === "rtl" ? "ArrowLeft" : "ArrowRight");
    await expect(rawMode).toBeFocused();
    await page.keyboard.press("Space");
    await expect(rawMode).toHaveAttribute("aria-checked", "true");
    await page.keyboard.press(direction === "rtl" ? "ArrowRight" : "ArrowLeft");
    await expect(treeMode).toBeFocused();
    await page.keyboard.press("Space");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      320
    );
    const expand = viewer.getByRole("button", { name: "Expand all" });
    await expand.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const tree = viewer.getByRole("region", { name: /^DlouhýStrom/u });
    await expect(tree).toBeFocused();
    await expect(tree).toHaveCSS("outline-style", "auto");
    const leaf = tree.getByText('"Deepest leaf"', { exact: true });
    const endVisible = () =>
      leaf.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const text = range.getBoundingClientRect();
        const clip = element.closest("section").getBoundingClientRect();
        return text.left >= clip.left && text.right <= clip.right;
      });
    assert.equal(await endVisible(), false);
    for (let step = 0; step < 30; step += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- Real keyboard scrolling uses sequential keys.
      await page.keyboard.press(
        direction === "rtl" ? "ArrowLeft" : "ArrowRight"
      );
    }
    await expect.poll(endVisible).toBe(true);
    await expect(tree).toBeFocused();
  });
}

for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const width of [390, 1280]) {
      test(`JSON viewer ${theme} ${direction} ${width}`, async (context) => {
        const page = await browser.newPage({
          reducedMotion: "reduce",
          viewport: { height: 900, width },
        });
        context.after(async () => {
          await page.close();
        });
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.addInitScript(() => {
          window.jsonViolations = [];
          document.addEventListener("securitypolicyviolation", (event) =>
            window.jsonViolations.push(event.violatedDirective)
          );
        });
        await page.goto(`${url}?dir=${direction}`);
        await page.evaluate(
          ({ themeName, dir }) => {
            document.documentElement.className = `bezny-${themeName}`;
            document.documentElement.dir = dir;
          },
          { dir: direction, themeName: theme }
        );
        const viewer = page.getByRole("region", { name: "Task payload" });
        const branch = viewer.getByRole("button", { name: "a/b: Object(1)" });
        await branch.focus();
        await page.keyboard.press("Enter");
        await expect(branch).toHaveAttribute("aria-expanded", "true");
        const controlledId = await branch.getAttribute("aria-controls");
        await expect(page.locator(`[id="${controlledId}"]`)).toBeVisible();
        await page.keyboard.press("Space");
        await expect(branch).toBeFocused();
        await expect(page.locator(`[id="${controlledId}"]`)).toBeHidden();
        await viewer.getByRole("button", { name: "Expand all" }).click();
        const leaf = viewer.getByRole("button", { name: '"override"' });
        await leaf.focus();
        await page.keyboard.press("Enter");
        await expect(page.getByLabel("Inspected pointer")).toHaveText(
          "/a~1b/~0key/0/"
        );
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          )
        );
        await page.screenshot({
          fullPage: true,
          path: path.join(artifacts, `${theme}-${direction}-${width}.png`),
        });
        const tree = viewer.getByRole("radio", { name: "Tree" });
        await tree.focus();
        await page.keyboard.press(
          direction === "rtl" ? "ArrowLeft" : "ArrowRight"
        );
        await expect(viewer.getByRole("radio", { name: "Raw" })).toBeFocused();
        await page.keyboard.press("Enter");
        const raw = viewer.locator("pre");
        await expect(raw).toBeVisible();
        await expect(
          viewer.getByRole("button", { name: "Expand all" })
        ).toBeDisabled();
        await page.keyboard.press("Tab");
        await expect(raw).toBeFocused();
        assert.ok(
          await raw.evaluate(
            (element) => element.scrollWidth > element.clientWidth
          )
        );
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          )
        );
        const nested = page.getByRole("region", {
          name: "Nested light payload",
        });
        const nestedColor = await nested.evaluate(
          (element) => getComputedStyle(element).backgroundColor
        );
        assert.equal(nestedColor, "rgb(255, 255, 255)");
        assert.deepEqual(await page.evaluate(() => window.jsonViolations), []);
        assert.deepEqual(errors, []);
      });
    }
  }
}
