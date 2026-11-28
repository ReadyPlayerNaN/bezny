/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise shipped registered pages in a real browser. */
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("registered-filters-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);

for (const language of ["en", "ar"]) {
  test(`palette search stays visible when results scroll (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 240, width: 568 },
    });
    context.after(() => page.close());
    await page.goto(
      `${new URL(fixture.url).origin}/articles?manyCommands&language=${language}`
    );
    await page.locator("html").evaluate((html) => {
      html.style.fontSize = "200%";
    });
    const { palette } = await page.evaluate(() => window.collectionLabels);
    await page
      .getByRole("button", { exact: true, name: palette })
      .press("Enter");
    const search = page.getByRole("combobox");
    await search.fill("Sample");
    await expect(page.getByRole("option")).toHaveCount(12);
    await search.press("End");
    const selected = page.getByRole("option", { selected: true });
    const list = page.getByRole("listbox");
    await expect(selected).toContainText("Sample 11");
    await expect(search).toBeFocused();
    await expect
      .poll(() => list.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    const [inputBox, optionBox, listBox, dialogBox] = await Promise.all([
      search.boundingBox(),
      selected.boundingBox(),
      list.boundingBox(),
      page.getByRole("dialog").boundingBox(),
    ]);
    assert.ok(inputBox && optionBox && listBox && dialogBox);
    assert.ok(
      inputBox.y >= dialogBox.y && inputBox.y + inputBox.height <= listBox.y
    );
    assert.ok(optionBox.y + optionBox.height <= listBox.y + listBox.height + 1);
    await search.press("Home");
    await expect(selected).toContainText("Sample 0");
    await expect(search).toBeFocused();
  });

  test(`palette editor actions remain reachable in short landscape (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 220, width: 520 },
    });
    context.after(() => page.close());
    await page.goto(
      `${new URL(fixture.url).origin}/articles?language=${language}`
    );
    await page.locator("html").evaluate((html) => {
      html.style.fontSize = "200%";
    });
    const labels = await page.evaluate(() => window.collectionLabels);
    const trigger = page.getByRole("button", {
      exact: true,
      name: labels.palette,
    });
    await trigger.press("Enter");
    const option = page.getByRole("option", {
      exact: true,
      name: labels.category,
    });
    await page.getByRole("combobox").fill("Category");
    await expect(option).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog");
    const apply = panel.getByRole("button", {
      exact: true,
      name: labels.apply,
    });
    await expect(apply).toBeVisible();
    const back = panel.locator('form > button[type="button"]');
    await apply.evaluate((button) => {
      button.textContent = "LongLocalizedApply".repeat(8);
    });
    await back.evaluate((button) => {
      button.textContent = "LongLocalizedBack".repeat(8);
    });
    const applyButton = panel.locator('form button[type="submit"]');
    await applyButton.focus();
    await expect(applyButton).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(back).toBeFocused();
    assert.ok(
      await panel.evaluate((element) => {
        const { bottom } = element.getBoundingClientRect();
        return (
          bottom <= innerHeight &&
          element.scrollTop > 0 &&
          element.scrollWidth === element.clientWidth
        );
      })
    );
    await page.keyboard.press("Enter");
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

for (const [language, height] of [
  ["ar", 240],
  ["en", 320],
]) {
  test(`short palette reveals rejection before returning to the textarea (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      reducedMotion: "reduce",
      viewport: { height, width: 568 },
    });
    context.after(() => page.close());
    await page.goto(
      `${new URL(fixture.url).origin}/articles?shortFailure&language=${language}`
    );
    await page.locator("html").evaluate((html) => {
      html.style.fontSize = "200%";
    });
    const labels = await page.evaluate(() => window.collectionLabels);
    const trigger = page.getByRole("button", {
      exact: true,
      name: labels.palette,
    });
    await trigger.press("Enter");
    await expect(
      page.getByRole("option", { name: "Write notes" })
    ).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    const notes = dialog.getByRole("textbox", { name: "Notes" });
    await expect(notes).toBeFocused();
    await expect(notes).toBeInViewport({ ratio: 1 });
    const apply = dialog.locator('form > button[type="submit"]');
    await apply.evaluate((button) => {
      button.textContent = button.textContent?.repeat(12) ?? "";
    });
    await page.keyboard.press("Tab");
    await expect(apply).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(notes).toBeFocused();
    await expect(notes).toBeInViewport({ ratio: 1 });
    await apply.press("Enter");
    const alert = dialog.getByRole("alert");
    await expect(alert).toBeFocused();
    await expect(alert).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Tab");
    await expect(notes).toBeFocused();
    await expect(notes).toBeInViewport({ ratio: 1 });
    await dialog.getByRole("button", { name: labels.apply }).press("Enter");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });
}

for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    test(`registered multi-choice ${theme} ${direction}`, async (context) => {
      const page = await fixture.browser.newPage({
        reducedMotion: "reduce",
        viewport: { height: 844, width: 390 },
      });
      context.after(async () => {
        await page.close();
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(
        `${new URL(fixture.url).origin}/articles?language=${direction === "rtl" ? "ar" : "en"}&theme=${theme}`
      );
      const labels = await page.evaluate(() => window.collectionLabels);
      const filter = page.getByRole("button", { name: /^Category:/u });
      await filter.focus();
      await page.keyboard.press("Enter");
      const news = page.getByRole("checkbox", { exact: true, name: "News" });
      await news.focus();
      await page.keyboard.press("Space");
      await expect(filter).toHaveText("Category: News");
      await page.keyboard.press("Escape");
      await expect(filter).toBeFocused();
      await filter.press("Enter");
      const guides = page.getByRole("checkbox", {
        exact: true,
        name: "Guides",
      });
      await guides.focus();
      await page.keyboard.press("Space");
      await expect(filter).toHaveText("Category: News, Guides");
      await page.keyboard.press("Escape");
      await expect(
        page.getByRole("link", { exact: true, name: "Beta" })
      ).toBeVisible();
      assert.deepEqual(
        JSON.parse(new URL(page.url()).searchParams.get("filters")),
        { category: '["news","guides"]' }
      );
      await page.reload();
      await expect(page.locator("html")).toHaveClass(`bezny-${theme}`);
      await expect(filter).toHaveText("Category: News, Guides");
      await page.goBack();
      await expect(filter).toHaveText("Category: News");
      await page
        .getByRole("button", { exact: true, name: labels.palette })
        .click();
      await page
        .getByRole("option", { exact: true, name: labels.category })
        .click();
      await page.getByRole("checkbox", { exact: true, name: "Guides" }).focus();
      await page.keyboard.press("Space");
      const geometry = await page.getByRole("dialog").evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const form = element.querySelector("form");
        return {
          bottom: rect.bottom,
          formScrollWidth: form?.scrollWidth,
          formWidth: form?.clientWidth,
          left: rect.left,
          right: rect.right,
          viewportHeight: innerHeight,
          viewportWidth: innerWidth,
        };
      });
      assert.ok(
        geometry.left >= 0 &&
          geometry.right <= geometry.viewportWidth &&
          geometry.bottom <= geometry.viewportHeight
      );
      assert.ok(geometry.formScrollWidth <= geometry.formWidth);
      await page.screenshot({
        path: path.join(fixture.artifacts, `${theme}-${direction}-palette.png`),
      });
      await page
        .getByRole("button", { exact: true, name: labels.apply })
        .click();
      await expect(filter).toHaveText("Category: News, Guides");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(
        page.getByRole("button", { exact: true, name: labels.palette })
      ).toBeFocused();
      await page.screenshot({
        path: path.join(fixture.artifacts, `${theme}-${direction}.png`),
      });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      );
      await page
        .getByRole("button", { exact: true, name: labels.clear })
        .click();
      await expect(filter).not.toHaveText(/News/u);
      assert.equal(new URL(page.url()).searchParams.has("filters"), false);
      await filter.click();
      await page
        .locator("label")
        .filter({ hasText: "Complete collection" })
        .click();
      await expect(filter).toHaveText("Category: Complete collection");
      assert.deepEqual(
        JSON.parse(new URL(page.url()).searchParams.get("filters")),
        { category: '["all"]' }
      );
      await expect(
        page.getByRole("checkbox", { exact: true, name: "Complete collection" })
      ).toBeChecked();
      await page.keyboard.press("Escape");
      await expect(filter).toBeFocused();
      await expect(page.getByText(labels.empty, { exact: true })).toBeVisible();
      const clear = page.getByRole("button", {
        exact: true,
        name: labels.clear,
      });
      const controls = page.getByRole("region", {
        exact: true,
        name: labels.controls,
      });
      await clear.press("Enter");
      await expect(clear).toHaveCount(0);
      await expect(
        page.getByRole("link", { exact: true, name: "Alpha" })
      ).toBeVisible();
      await expect(controls).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        page.getByRole("combobox", { exact: true, name: "Related category" })
      ).toBeFocused();
      assert.deepEqual(errors, []);
    });
  }
}
