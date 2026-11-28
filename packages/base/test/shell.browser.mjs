/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Test native HTML and responsive CSS in actual Chromium. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { Shell } from "@bezny/base";
import { chromium, expect } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const css = readFileSync(
  new URL(import.meta.resolve("@bezny/base/style.css")),
  "utf-8"
);
const markup = renderToStaticMarkup(
  createElement(
    Shell,
    {
      header: "Brand",
      navigation: createElement(
        "ul",
        null,
        createElement(
          "li",
          null,
          createElement("a", { href: "/articles" }, "Articles")
        )
      ),
    },
    "Page"
  )
);
const exercise = () => {
  const root = document.querySelector("[data-navigation]");
  const nav = root.querySelector("nav");
  const main = root.querySelector("main");
  const trigger = root.querySelector('button[popovertargetaction="toggle"]');
  const sample = () => ({
    display: getComputedStyle(nav).display,
    headerTop: root.querySelector("header").getBoundingClientRect().top,
    height: innerHeight,
    mainLeft: main.getBoundingClientRect().left,
    mainWidth: main.getBoundingClientRect().width,
    navHeight: nav.getBoundingClientRect().height,
    navLeft: nav.getBoundingClientRect().left,
    navTop: nav.getBoundingClientRect().top,
    navWidth: nav.getBoundingClientRect().width,
    open: nav.matches(":popover-open"),
    trigger: getComputedStyle(trigger).display,
    viewport: innerWidth,
  });
  const closed = sample();
  trigger.click();
  sample();
  const entering = root.getAnimations({ subtree: true });
  for (const animation of entering) {
    animation.pause();
    animation.currentTime = 100;
  }
  const halfway = sample();
  for (const animation of entering) {
    animation.finish();
  }
  const opened = sample();
  root.querySelector('button[popovertargetaction="hide"]').click();
  sample();
  const exiting = root.getAnimations({ subtree: true });
  for (const animation of exiting) {
    animation.pause();
    animation.currentTime = 60;
  }
  const closing = sample();
  for (const animation of exiting) {
    animation.finish();
  }
  const returned = sample();
  return {
    closed,
    closing,
    halfway,
    mainCount: root.querySelectorAll("main").length,
    navigationCount: root.querySelectorAll("nav").length,
    opened,
    returned,
  };
};
const assertSidebarSlide = (samples, navStart, navOffscreen) => {
  for (const { navLeft } of samples) {
    assert.ok(navLeft > Math.min(navStart, navOffscreen));
    assert.ok(navLeft < Math.max(navStart, navOffscreen));
  }
};
for (const width of [639, 640, 1023, 1024, 1280]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const reduced of [false, true]) {
      test(`single native navigation at ${width}px ${direction}, reduced motion ${reduced}`, () => {
        const directory = mkdtempSync(path.join(tmpdir(), "bezny-shell-"));
        try {
          const fixture = path.join(directory, "shell.html");
          writeFileSync(
            fixture,
            `<!doctype html><html dir="${direction === "rtl" ? "ltr" : "rtl"}"><head><style>${css} html,body{margin:0;overflow:hidden}</style></head><body><div dir="${direction}">${markup}</div><pre id="results"></pre><script>document.getElementById('results').textContent=JSON.stringify((${exercise.toString()})());</script></body></html>`
          );
          const browser = spawnSync(
            process.env.CHROMIUM_PATH ?? "chromium",
            [
              "--headless",
              "--no-sandbox",
              "--disable-gpu",
              "--no-first-run",
              ...(reduced ? ["--force-prefers-reduced-motion"] : []),
              `--user-data-dir=${path.join(directory, "profile")}`,
              `--window-size=${width},900`,
              "--virtual-time-budget=1000",
              "--dump-dom",
              pathToFileURL(fixture).href,
            ],
            { encoding: "utf-8", maxBuffer: 2 * 1024 * 1024, timeout: 30_000 }
          );
          assert.ifError(browser.error);
          assert.equal(browser.status, 0, browser.stderr);
          const match = browser.stdout.match(
            /<pre id="results">(?<data>[^<]+)<\/pre>/u
          );
          assert.ok(match, browser.stdout);
          const {
            closed,
            halfway,
            opened,
            closing,
            returned,
            navigationCount,
            mainCount,
          } = JSON.parse(match.groups.data);
          assert.equal(navigationCount, 1);
          assert.equal(mainCount, 1);
          assert.equal(closed.viewport, width);
          assert.equal(closed.display, width >= 1024 ? "block" : "none");
          assert.equal(closed.trigger, width >= 1024 ? "none" : "flex");
          assert.equal(opened.open, true);
          assert.equal(returned.open, false);
          assert.equal(opened.headerTop, 0);
          assert.equal(opened.navWidth, width < 640 ? width : 256);
          assert.equal(opened.navTop, width < 640 ? 0 : 48);
          if (width < 640) {
            assert.equal(opened.navHeight, opened.height);
          }
          if (width >= 640 && width < 1024) {
            assert.equal(closed.mainWidth, width);
            assert.equal(opened.mainWidth, width);
            assert.equal(closed.mainLeft, 0);
            assert.equal(opened.mainLeft, direction === "ltr" ? 256 : -256);
            const navStart = direction === "ltr" ? 0 : width - 256;
            const navOffscreen = direction === "ltr" ? -256 : width;
            assert.equal(opened.navLeft, navStart);
            assert.equal(returned.mainLeft, 0);
            assert.equal(returned.display, "none");
            if (!reduced) {
              assertSidebarSlide([halfway, closing], navStart, navOffscreen);
              assert.ok(
                Math.abs(halfway.mainLeft) > 0 &&
                  Math.abs(halfway.mainLeft) < 256
              );
              assert.ok(
                Math.abs(closing.mainLeft) > 0 &&
                  Math.abs(closing.mainLeft) < 256
              );
            }
          }
          if (width >= 1024) {
            assert.equal(opened.mainLeft, direction === "ltr" ? 256 : 0);
            assert.equal(returned.display, "block");
            assert.equal(opened.mainWidth, width - 256);
          }
        } finally {
          rmSync(directory, { force: true, recursive: true });
        }
      });
    }
  }
}

const keyboardMarkup = renderToStaticMarkup(
  createElement(
    Shell,
    {
      footer: createElement(
        "button",
        { id: "footer", type: "button" },
        "Footer action"
      ),
      header: createElement(
        "button",
        { id: "toolbar", type: "button" },
        "Toolbar action"
      ),
      navigation: createElement(
        "a",
        { href: "/articles", id: "nav-link" },
        "Articles"
      ),
    },
    createElement(
      "div",
      { className: "actions" },
      createElement(
        "button",
        { id: "leading", type: "button" },
        "Leading action"
      ),
      createElement(
        "button",
        { id: "trailing", type: "button" },
        "Trailing action"
      )
    )
  )
);

const expectVisibleFocus = async (page, selector) => {
  const target = page.locator(selector);
  await expect(target).toBeFocused();
  await expect
    .poll(
      () =>
        target.evaluate((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect();
          return [left + 1, right - 1].every((x) =>
            element.contains(document.elementFromPoint(x, (top + bottom) / 2))
          );
        }),
      { message: selector }
    )
    .toBe(true);
};

const leftOf = async (locator) => {
  const { x } = await locator.boundingBox();
  return x;
};

for (const direction of ["ltr", "rtl"]) {
  test(`compact keyboard push and resize with inherited ${direction}`, async () => {
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    });
    try {
      const page = await browser.newPage({
        viewport: { height: 900, width: 640 },
      });
      await page.setContent(`<!doctype html><html dir="${direction === "rtl" ? "ltr" : "rtl"}"><style>${css}
        body{margin:0}footer{text-align:end}.actions{display:flex;justify-content:space-between}
        </style><body><div dir="${direction}">${keyboardMarkup}</div></body></html>`);
      const trigger = 'button[popovertargetaction="toggle"]';
      const nav = page.locator("nav");
      const main = page.locator("main");
      const tabThrough = async (selectors, key = "Tab") => {
        for (const selector of selectors) {
          // oxlint-disable-next-line eslint/no-await-in-loop -- Focus order is sequential.
          await page.keyboard.press(key);
          // oxlint-disable-next-line eslint/no-await-in-loop -- Check each intermediate focus stop.
          await expectVisibleFocus(page, selector);
        }
      };
      await tabThrough([trigger]);
      await page.keyboard.press("Enter");
      await expect.poll(() => leftOf(nav)).toBe(direction === "rtl" ? 384 : 0);
      assert.equal(await leftOf(main), direction === "rtl" ? -256 : 256);
      const { width } = await main.boundingBox();
      assert.equal(width, 640);
      await tabThrough([
        "#nav-link",
        "#toolbar",
        "#leading",
        "#trailing",
        "#footer",
      ]);
      await tabThrough(
        ["#trailing", "#leading", "#toolbar", "#nav-link", trigger],
        "Shift+Tab"
      );
      await page.keyboard.press("Escape");
      await expect(nav).not.toBeVisible();
      await expectVisibleFocus(page, trigger);
      await page.keyboard.press("Enter");
      await tabThrough(["#nav-link", "#toolbar", "#leading", "#trailing"]);
      assert.equal(
        await page.evaluate(() => document.scrollingElement.scrollWidth),
        640
      );
      await page.setViewportSize({ height: 900, width: 1024 });
      await expectVisibleFocus(page, "#trailing");
      assert.equal(await leftOf(nav), direction === "rtl" ? 768 : 0);
      await page.setViewportSize({ height: 900, width: 640 });
      await expectVisibleFocus(page, "#trailing");
      await page.keyboard.press("Escape");
      await expect(nav).not.toBeVisible();
      assert.equal(await leftOf(main), 0);
      await expectVisibleFocus(page, "#trailing");
      await tabThrough(["#leading", "#toolbar", trigger], "Shift+Tab");
      await page.keyboard.press("Enter");
      await expect
        .poll(() => leftOf(main))
        .toBe(direction === "rtl" ? -256 : 256);
    } finally {
      await browser.close();
    }
  });
}
