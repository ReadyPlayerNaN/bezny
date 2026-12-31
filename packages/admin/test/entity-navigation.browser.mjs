/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Browser-only drawer behavior. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("entity-navigation-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

test("withdrawing a sidebar target clears active keyboard hints", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 900, width: 1440 },
  });
  context.after(() => page.close());
  await page.goto(`${fixture.url}?discovery`);
  const pages = page.getByRole("link", { name: "Pages" });
  await expect(pages).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.locator("[data-bezny-hint-code]")).toHaveCount(2);
  await page.evaluate(() =>
    window.dispatchEvent(new Event("withdraw-pages-discovery"))
  );
  await expect(pages).toHaveCount(0);
  await expect(page.locator("[data-bezny-hint-code]")).toHaveCount(0);
  await page.keyboard.press("f");
  await expect(page.locator("[data-bezny-hint-code]")).toHaveCount(1);
});

const expectPortalPresentation = async (overlay, language, color) => {
  await expect(overlay).toHaveAttribute("lang", language);
  await expect(overlay).toHaveCSS(
    "direction",
    language === "ar" ? "rtl" : "ltr"
  );
  await expect(overlay).toHaveCSS("background-color", color);
};

for (const portal of ["default", "custom"]) {
  test(`chrome portals keep locale and the ${portal} theme`, async (context) => {
    const page = await fixture.browser.newPage({
      colorScheme: "light",
      reducedMotion: "reduce",
      viewport: { height: 800, width: 390 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?portal=${portal}`);
    const color =
      portal === "default" ? "rgb(37, 43, 47)" : "rgb(255, 255, 255)";
    const account = page.getByRole("button", { name: "Account menu" });
    await account.press("Enter");
    const menu = page.getByRole("menu");
    await expectPortalPresentation(menu, "en", color);
    await menu.getByRole("menuitemradio", { name: "العربية" }).press("Enter");
    const arabicAccount = page.getByRole("button", { name: "قائمة الحساب" });
    await expect(arabicAccount).toBeFocused();
    await arabicAccount.press("Enter");
    await expectPortalPresentation(menu, "ar", color);
    await menu.getByRole("menuitem", { name: "تعديل الحساب" }).press("Enter");
    await expectPortalPresentation(
      page.getByRole("dialog", { name: "تعديل الحساب" }),
      "ar",
      color
    );
    await page.keyboard.press("Escape");
    await expect(arabicAccount).toBeFocused();
    const palette = page.getByRole("button", { name: "لوحة الأوامر" });
    await palette.press("Enter");
    const paletteDialog = page.getByRole("dialog", { name: "لوحة الأوامر" });
    await expectPortalPresentation(paletteDialog, "ar", color);
    await paletteDialog.getByRole("option", { name: /Choose status/u }).click();
    const status = paletteDialog.getByRole("combobox", { name: "Status" });
    await expect(status).toBeFocused();
    await status.press("Space");
    const list = paletteDialog.getByRole("listbox");
    const picker = paletteDialog.getByRole("dialog", {
      name: "Filter options",
    });
    await expect(picker).toHaveCSS("direction", "rtl");
    await expect(picker).toHaveCSS("background-color", color);
    assert.equal(
      await picker.evaluate((node) => node.closest("[lang]")?.lang),
      "ar"
    );
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(status).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(palette).toBeFocused();

    await palette.press("Enter");
    await paletteDialog.getByRole("option", { name: /Choose status/u }).click();
    const apply = paletteDialog.getByRole("button", { name: "تنفيذ الأمر" });
    await apply.press("Enter");
    const error = paletteDialog.getByRole("alert");
    await expect(error).toBeVisible();
    await expect(status).toHaveAttribute(
      "aria-describedby",
      await error.getAttribute("id")
    );
    await expect(status).toBeFocused();
    await status.press("Space");
    const filter = picker.getByRole("combobox");
    await expect(filter).toBeFocused();
    await filter.fill("Published");
    await page.keyboard.press("ArrowDown");
    await expect(filter).toHaveAttribute(
      "aria-activedescendant",
      await list.getByRole("option", { name: "Published" }).getAttribute("id")
    );
    await page.keyboard.press("Enter");
    await expect(status).toHaveText("Published");
    await expect(list).toBeHidden();
    await expect(status).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(apply).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Applied status")).toHaveText("published");
    await expect(palette).toBeFocused();
  });
}

for (const direction of ["ltr", "rtl"]) {
  test(`compact drawer closes and focuses the new heading (${direction})`, async (context) => {
    const page = await fixture.browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 700, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?dir=${direction}`);
    await expect(page.getByRole("heading", { name: "Books" })).toBeVisible();
    const openNavigation = page.getByRole("button", {
      name: direction === "rtl" ? "فتح قائمة الكيانات" : "Open navigation",
    });
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", {
        name: direction === "rtl" ? "تخطَّ إلى المحتوى" : "Skip to content",
      })
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(openNavigation).toBeFocused();
    await page.keyboard.press("Enter");
    const nav = page.getByRole("navigation", {
      name: direction === "rtl" ? "الكيانات" : "Entities",
    });
    await expect(
      nav.getByRole("button", {
        name: direction === "rtl" ? "إغلاق قائمة الكيانات" : "Close navigation",
      })
    ).toBeVisible();
    const pages = nav.getByRole("link", { name: "Pages" });
    await expect(nav).toHaveCSS("direction", direction);
    const intercepted = await pages.evaluate((link) => {
      let prevented = true;
      link.ownerDocument.addEventListener(
        "click",
        (event) => {
          prevented = event.defaultPrevented;
          // Avoid opening another tab in the fixture.
          event.preventDefault();
        },
        { once: true }
      );
      link.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          ctrlKey: true,
        })
      );
      return prevented;
    });
    expect(intercepted).toBe(false);
    await expect(nav).toBeVisible();
    await expect(pages).not.toHaveAttribute("aria-current", "page");
    await pages.press("Enter");
    await expect(nav).toBeHidden();
    await expect(page.getByRole("heading", { name: "Pages" })).toBeFocused();
  });
}

test("the desktop sidebar remains visible and keeps link focus", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 720, width: 1280 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  const main = page.getByRole("main");
  await expect(main).toHaveCount(1);
  await expect(main.getByRole("heading", { name: "Books" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Entities" });
  await expect(nav.getByRole("link", { name: "Books" })).toHaveAttribute(
    "aria-current",
    "page"
  );
  const pages = nav.getByRole("link", { name: "Pages" });
  await pages.press("Enter");
  await expect(main.getByRole("heading", { name: "Pages" })).toBeVisible();
  await expect(nav).toBeVisible();
  await expect(pages).toBeFocused();
  await expect(pages).toHaveAttribute("aria-current", "page");
  await main.getByRole("link", { name: "Sample Page" }).click();
  await expect(
    main.getByRole("heading", { name: "Sample Page" })
  ).toBeVisible();
  await expect(pages).not.toHaveAttribute("aria-current", "page");
  await expect(pages).toHaveAttribute("data-current-collection", "");
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("button", { name: "Refresh records" })
  ).toBeVisible();
  await header.getByRole("button", { name: "Command palette" }).press("Enter");
  const palette = page.getByRole("dialog", { name: "Command palette" });
  await palette.getByRole("option", { name: "List Books" }).click();
  await expect(main.getByRole("heading", { name: "Books" })).toBeVisible();
});

test("the default workspace separates chrome and active navigation in both themes", async (context) => {
  const page = await fixture.browser.newPage({
    colorScheme: "light",
    viewport: { height: 900, width: 1720 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  const workspace = page
    .getByRole("region", { exact: true, name: "Books" })
    .and(page.locator("[aria-labelledby]"));
  await expect(workspace).toHaveCSS("max-inline-size", "1152px");
  const nav = page.getByRole("navigation", { name: "Entities" });
  const active = nav.getByRole("link", { name: "Books" });
  const tones = async () => ({
    active: await active.evaluate(
      (node) => getComputedStyle(node).backgroundColor
    ),
    canvas: await page
      .getByRole("banner")
      .evaluate((node) => getComputedStyle(node.parentElement).backgroundColor),
    nav: await nav.evaluate((node) => getComputedStyle(node).backgroundColor),
  });
  const light = await tones();
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await tones();
  for (const scheme of [light, dark]) {
    assert.notEqual(scheme.active, scheme.nav);
  }
  assert.equal(light.canvas, light.nav);
  assert.notEqual(dark.canvas, dark.nav);
  assert.notEqual(light.canvas, dark.canvas);
  await page.emulateMedia({ forcedColors: "active" });
  await expect(active).toHaveCSS("text-decoration-line", "underline");
});

test("the default collection separates record cards and distinguishes selection", async (context) => {
  const page = await fixture.browser.newPage({
    colorScheme: "light",
    hasTouch: true,
    isMobile: true,
    viewport: { height: 800, width: 390 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  const main = page.getByRole("main");
  const records = main.locator("[data-admin-collection-records]");
  const rows = records.getByRole("group");
  await expect(rows).toHaveCount(2);
  const row = rows.filter({
    has: page.getByRole("link", { name: "Sample Book" }),
  });
  const second = rows.filter({
    has: page.getByRole("link", { name: "Another Book" }),
  });
  await Promise.all(
    [row, second].flatMap((card) => [
      expect(card).toHaveCSS("border-top-left-radius", "16px"),
      expect(card).toHaveCSS("border-bottom-right-radius", "16px"),
      expect(card).toHaveCSS("border-bottom-width", "1px"),
    ])
  );
  await expect(records).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const firstBounds = await row.boundingBox();
  const secondBounds = await second.boundingBox();
  assert.ok(firstBounds && secondBounds);
  assert.equal(secondBounds.y - firstBounds.y - firstBounds.height, 8);
  await expect(main.getByRole("navigation")).toBeVisible();
  await expect(records.getByRole("navigation")).toHaveCount(0);
  const originalBackground = await row.evaluate(
    (node) => getComputedStyle(node).backgroundColor
  );
  await row.getByRole("checkbox").check();
  await expect(row).toHaveAttribute("data-selected", "true");
  await expect(row).not.toHaveCSS("background-color", originalBackground);
  assert.ok(
    await main.evaluate((node) => node.scrollWidth <= node.clientWidth)
  );
});

const expectControlGeometry = async (control, height, radius = "6px") => {
  await expect(control).toBeVisible();
  await expect(control).toHaveCSS("height", height);
  await expect(control).toHaveCSS("border-radius", radius);
};

test("header actions are compact and round while listing filters remain smaller than pagination controls", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 800, width: 390 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  const header = page.getByRole("banner");
  const navigationTrigger = header.getByRole("button", {
    name: "Open navigation",
  });
  const pager = page.getByRole("main").getByRole("navigation");
  const roundActions = [
    header.getByRole("button", { name: "Command palette" }),
    header.getByRole("button", { name: "Refresh records" }),
  ];
  const standardControls = [
    pager.getByRole("button", { name: "Previous page" }),
    pager.getByRole("link", { name: "Page 1" }),
    pager.getByRole("combobox"),
  ];
  const filters = [
    page.getByRole("button", { name: "Search: All" }),
    page.getByRole("button", { name: "Status: All" }),
  ];
  await Promise.all([
    expectControlGeometry(navigationTrigger, "36px"),
    expect(navigationTrigger).toHaveCSS("width", "36px"),
    ...roundActions.flatMap((control) => [
      expectControlGeometry(control, "36px", "50%"),
      expect(control).toHaveCSS("width", "36px"),
    ]),
    ...standardControls.map((control) =>
      expectControlGeometry(control, "40px")
    ),
    ...filters.map((control) => expectControlGeometry(control, "32px")),
  ]);
  await navigationTrigger.press("Enter");
  const drawerClose = page
    .getByRole("navigation", { name: "Entities" })
    .getByRole("button", { name: "Close navigation" });
  await expect(drawerClose).toHaveCSS("height", "40px");
  await expect(drawerClose).toHaveCSS("border-radius", "6px");
});
