/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Browser-only drawer behavior. */
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("entity-navigation-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
});
test.after(fixture.close);

for (const direction of ["ltr", "rtl"]) {
  test(`compact drawer closes and focuses the new heading (${direction})`, async (context) => {
    const page = await fixture.browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 700, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${fixture.url}?dir=${direction}`);
    await expect(
      page.getByRole("heading", { name: "Book collection" })
    ).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Open navigation" })
    ).toBeFocused();
    await page.keyboard.press("Enter");
    const nav = page.getByRole("navigation", { name: "Entities" });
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
    await expect(
      page.getByRole("heading", { name: "Page collection" })
    ).toBeFocused();
  });
}

test("the desktop sidebar remains visible and keeps link focus", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 720, width: 1280 },
  });
  context.after(() => page.close());
  await page.goto(fixture.url);
  await expect(
    page.getByRole("heading", { name: "Book collection" })
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Entities" });
  const pages = nav.getByRole("link", { name: "Pages" });
  await pages.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Page collection" })
  ).toBeVisible();
  await expect(nav).toBeVisible();
  await expect(pages).toBeFocused();
});
