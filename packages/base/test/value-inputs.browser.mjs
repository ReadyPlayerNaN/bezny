import assert from "node:assert/strict";

import { startComponentBrowser } from "./component-browser-server.mjs";

/* oxlint-disable no-await-in-loop -- Focus, emulation and keyboard state must change sequentially. */
const app = await startComponentBrowser("value-inputs-browser");
try {
  for (const hasTouch of [false, true]) {
    const page = await app.browser.newPage({
      hasTouch,
      reducedMotion: "reduce",
      viewport: { height: 900, width: hasTouch ? 320 : 1024 },
    });
    await page.goto(app.url);
    const controls = page.locator('[id^="print-"]:not([role="slider"])');
    await controls.first().waitFor({ timeout: 5000 });
    assert.equal(await controls.count(), 7);
    const range = page.getByRole("group", { name: "Publication dates" });
    const from = range.getByRole("textbox", { name: "From" });
    const applyDates = page.getByRole("button", { name: "Apply dates" });
    await from.fill("invalid");
    await (hasTouch ? applyDates.tap() : applyDates.click());
    await range.getByRole("alert").waitFor({ timeout: 3000 });
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("name") === "range.from",
      null,
      { timeout: 3000 }
    );
    assert.ok(
      await from.evaluate((el) =>
        el
          .getAttribute("aria-describedby")
          .split(" ")
          .some((id) => document.querySelector(`#${id}`)?.role === "alert")
      )
    );
    await range.getByRole("button", { name: "Clear range" }).click();
    await range.getByRole("alert").waitFor({ state: "hidden", timeout: 3000 });
    const event = page.getByRole("link", { name: /Proofreading/u }).first();
    await event.press("Tab");
    await page.keyboard.press("Shift+Tab");
    assert.ok(
      await event.evaluate(
        (el) =>
          document.activeElement === el &&
          getComputedStyle(el).boxShadow !== "none"
      )
    );
    assert.ok(
      (await event.evaluate((el) => el.offsetHeight)) >= (hasTouch ? 48 : 24)
    );
    const secret = page.locator('#password-example input[name="secret"]');
    const reveal = page.getByRole("switch", { exact: true, name: "Show key" });
    for (const type of ["password", "text"]) {
      assert.equal(await secret.getAttribute("type"), type);
      assert.ok(
        (await secret.evaluate((el) => el.offsetHeight)) >= (hasTouch ? 48 : 24)
      );
      await reveal.press("Space");
    }
    const slider = page.getByRole("slider", { name: "Ink intensity" });
    const backgrounds = new Set();
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      for (const control of await controls.all()) {
        await control.focus();
        const state = await control.evaluate((element) => {
          const frame = getComputedStyle(
            element.id === "print-zone" ? element : element.parentElement
          );
          const rect = element.getBoundingClientRect();
          return {
            background: frame.backgroundColor,
            focus: frame.boxShadow,
            height: rect.height,
            label: element.labels.length,
            right: rect.right,
          };
        });
        assert.ok(
          state.label &&
            state.height >= (hasTouch ? 48 : 24) &&
            state.right <= page.viewportSize().width,
          JSON.stringify(state)
        );
        assert.notEqual(state.focus, "none");
        backgrounds.add(state.background);
      }
      await slider.focus();
      assert.notEqual(
        await slider.evaluate((element) => getComputedStyle(element).boxShadow),
        "none"
      );
      assert.equal(
        await slider.evaluate(
          (element) =>
            getComputedStyle(element).borderColor ===
            getComputedStyle(
              element.parentElement.parentElement.firstElementChild
                .firstElementChild
            ).backgroundColor
        ),
        true
      );
    }
    assert.equal(backgrounds.size, 2);
    const zone = page.getByRole("combobox", { name: "Time zone" });
    if (hasTouch) {
      await zone.selectOption("UTC");
      assert.equal(await zone.inputValue(), "UTC");
    } else {
      await zone.press("Enter");
      await page
        .getByRole("option", { exact: true, name: "UTC" })
        .click({ timeout: 3000 });
      assert.match(await zone.textContent(), /UTC/u);
    }
    await slider.press("ArrowRight");
    assert.equal(await slider.getAttribute("aria-valuenow"), "76");
    await slider.press("End");
    assert.equal(await slider.getAttribute("aria-valuenow"), "100");
    await slider.locator("../..").click();
    assert.equal(await slider.getAttribute("aria-valuenow"), "50");
    await page.getByLabel("Copies").press("ArrowUp");
    assert.equal(await page.getByLabel("Copies").inputValue(), "2");
    await page.emulateMedia({ forcedColors: "active" });
    await page.keyboard.press("Tab");
    assert.notEqual(
      await slider.evaluate(
        (element) => getComputedStyle(element).outlineStyle
      ),
      "none"
    );
    const duration = page.getByRole("textbox", { name: "Run duration" });
    await duration.fill("1:30");
    await duration.blur();
    assert.equal(
      await page.locator('[name="duration"]').inputValue(),
      "PT1H30M"
    );
    await duration.fill("2 months 1h 30m");
    assert.equal(
      await page.locator('[name="duration"]').inputValue(),
      "P2MT1H30M"
    );
    await page.close();
  }
} finally {
  await app.close();
}
