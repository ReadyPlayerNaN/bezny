/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Verify published prose typography and native semantic content in Chromium. */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { Prose, TableScrollArea } from "@bezny/base";
import { chromium, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const css = readFileSync(
  new URL(import.meta.resolve("@bezny/base/style.css")),
  "utf-8"
);
const artifacts = fileURLToPath(
  new URL("../../../.tmp/prose-browser/", import.meta.url)
);
mkdirSync(artifacts, { recursive: true });
const longText = "unbreakable".repeat(60);
const markup = renderToStaticMarkup(
  createElement(
    Prose,
    { id: "prose" },
    ...[1, 2, 3, 4, 5, 6].map((level) =>
      createElement(`h${level}`, { key: level }, `Heading ${level}`)
    ),
    createElement(
      "p",
      null,
      "Readable legal content with ",
      createElement("a", { href: "#terms" }, "terms"),
      " and ",
      createElement("code", null, "inline code"),
      "."
    ),
    createElement("ul", null, createElement("li", null, "A clause")),
    createElement("blockquote", null, "A quotation"),
    createElement(
      "pre",
      { tabIndex: 0 },
      createElement("code", null, longText)
    ),
    createElement(
      "table",
      null,
      createElement("caption", null, "Authored table"),
      createElement(
        "tbody",
        null,
        createElement(
          "tr",
          null,
          createElement("th", { scope: "row" }, "Policy"),
          createElement("td", null, longText)
        )
      )
    ),
    createElement("hr"),
    createElement("p", null, "Final paragraph")
  )
);
const denseTable = renderToStaticMarkup(
  createElement(
    Prose,
    null,
    createElement(
      TableScrollArea,
      { label: "Policy columns" },
      createElement(
        "table",
        null,
        createElement("caption", null, "Policy comparison"),
        createElement(
          "thead",
          null,
          createElement(
            "tr",
            null,
            ...Array.from({ length: 12 }, (_, index) =>
              createElement(
                "th",
                { key: index, scope: "col" },
                `Policy ${index + 1}`
              )
            )
          )
        ),
        createElement(
          "tbody",
          null,
          createElement(
            "tr",
            null,
            ...Array.from({ length: 12 }, (_, index) =>
              createElement("td", { key: index }, `Rating ${index + 1}`)
            )
          )
        )
      )
    )
  )
);
const cellFitsScrollport = (cell) =>
  cell.evaluate((element) => {
    const cellRect = element.getBoundingClientRect();
    const clip = element.closest("section").getBoundingClientRect();
    return cellRect.left >= clip.left && cellRect.right <= clip.right;
  });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  headless: true,
});
test.after(async () => {
  await browser.close();
});
for (const direction of ["ltr", "rtl"]) {
  test(`dense Prose tables scroll locally by keyboard (${direction})`, async (context) => {
    const page = await browser.newPage({
      forcedColors: "active",
      viewport: { height: 900, width: 320 },
    });
    context.after(() => page.close());
    await page.setContent(
      `<!doctype html><html dir="${direction}"><style>${css}html{font-size:200%} table{min-inline-size:24rem}</style><body>${denseTable}</body></html>`
    );
    const scroller = page.getByRole("region", { name: "Policy columns" });
    await expect(
      scroller.getByRole("table", { name: "Policy comparison" })
    ).toBeVisible();
    const start = scroller.getByRole("columnheader", {
      exact: true,
      name: "Policy 1",
    });
    const end = scroller.getByRole("columnheader", { name: "Policy 12" });
    await page.keyboard.press("Tab");
    await expect(scroller).toBeFocused();
    await expect(scroller).toHaveCSS("outline-style", "auto");
    assert.equal(await cellFitsScrollport(start), true);
    assert.equal(await cellFitsScrollport(end), false);
    const towardsEnd = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const towardsStart = direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    for (let step = 0; step < 16; step += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- Keyboard scrolling is sequential.
      await page.keyboard.press(towardsEnd);
    }
    await expect.poll(() => cellFitsScrollport(end)).toBe(true);
    for (let step = 0; step < 16; step += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- Keyboard scrolling is sequential.
      await page.keyboard.press(towardsStart);
    }
    await expect.poll(() => cellFitsScrollport(start)).toBe(true);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      320
    );
  });
}
for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    test(`prose ${theme} ${direction}`, async (context) => {
      const page = await browser.newPage({
        viewport: { height: 900, width: 390 },
      });
      context.after(async () => {
        await page.close();
      });
      await page.setContent(
        `<!doctype html><html class="bezny-${theme}" dir="${direction}"><head><style>${css}</style></head><body>${markup}</body></html>`
      );
      await expect(page.getByRole("heading")).toHaveCount(6);
      await expect(
        page.getByRole("table", { name: "Authored table" })
      ).toBeVisible();
      const sizes = await page
        .locator("h1,h2,h3,h4,h5,h6")
        .evaluateAll((headings) =>
          headings.map((heading) =>
            Number(getComputedStyle(heading).fontSize.replace("px", ""))
          )
        );
      assert.deepEqual(sizes, [32, 24, 20, 18, 16, 14]);
      assert.equal(
        await page
          .locator("#prose")
          .evaluate((element) => getComputedStyle(element).lineHeight),
        "28px"
      );
      assert.ok(
        await page
          .locator("pre")
          .evaluate((element) => element.scrollWidth > element.clientWidth)
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      );
      const link = page.getByRole("link", { name: "terms" });
      await link.focus();
      await expect(link).toBeFocused();
      assert.notEqual(
        await link.evaluate((element) => getComputedStyle(element).boxShadow),
        "none"
      );
      assert.equal(
        await page
          .locator("blockquote")
          .evaluate(
            (element) => getComputedStyle(element).borderInlineStartWidth
          ),
        "1px"
      );
      await page.screenshot({
        fullPage: true,
        path: path.join(artifacts, `${theme}-${direction}.png`),
      });
    });
  }
}
