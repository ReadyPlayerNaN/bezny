/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Exercise shipped modal behavior in real Chromium with strict CSP. */
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { chromium, expect } from "@playwright/test";
import { build } from "vite";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const scratch = fileURLToPath(
  new URL("../../../.tmp/scroll-lock/", import.meta.url)
);
await mkdir(scratch, { recursive: true });
const directory = await mkdtemp(path.join(scratch, "browser-"));
await build({
  build: {
    emptyOutDir: false,
    outDir: directory,
    rolldownOptions: {
      input: path.join(packageRoot, "test/scroll-lock-browser.html"),
    },
  },
  configFile: false,
  logLevel: "warn",
  root: packageRoot,
});
const contentTypes = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
};
const server = createServer(async (request, response) => {
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  );
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Cache-Control", "no-store");
  response.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()"
  );
  const { pathname } = new URL(request.url ?? "/", "http://127.0.0.1");
  const target = path.resolve(directory, `.${pathname}`);
  const type = contentTypes[path.extname(target)];
  if (
    request.method !== "GET" ||
    !target.startsWith(`${directory}${path.sep}`) ||
    !type
  ) {
    response.writeHead(404).end();
    return;
  }
  try {
    const contents = await readFile(target);
    response.setHeader("Content-Type", type);
    response.writeHead(200).end(contents);
  } catch {
    response.writeHead(404).end();
  }
});
const listening = once(server, "listening");
server.listen(0, "127.0.0.1");
await listening;
const address = server.address();
assert.ok(address && typeof address === "object");
const origin = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-features=OverlayScrollbar"],
  executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  headless: true,
  ignoreDefaultArgs: ["--hide-scrollbars"],
});
test.after(async () => {
  await browser.close();
  await server[Symbol.asyncDispose]();
});
for (const [portal, scope, theme, direction, search] of [
  ["default", "#context-scope", "dark", "ltr", ""],
  ["explicit", "#context-explicit", "light", "ltr", ""],
  ["body", "body", "light", "ltr", ""],
  ["default", "#context-scope", "dark", "rtl", "&contextRtl"],
  ["body", "body", "light", "rtl", "&contextRtl"],
  [
    "explicit",
    "#context-explicit",
    "light",
    "ltr",
    "&contextRtl&contextLtrOverride",
  ],
]) {
  test(`context menu and submenu respect the ${portal} portal (${direction}${search})`, async (context) => {
    const page = await browser.newPage({
      colorScheme: "light",
      viewport: { height: 240, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(
      `${origin}/test/scroll-lock-browser.html?contextTheme=${portal}${search}`
    );
    const trigger = page.getByRole("button", { name: "Themed row" });
    await trigger.press("Shift+F10");
    const more = page.getByRole("menuitem", { name: "More" });
    await expect(more).toBeFocused();
    await page.keyboard.press(direction === "rtl" ? "ArrowRight" : "ArrowLeft");
    await expect(page.getByRole("menu")).toHaveCount(1);
    await page.keyboard.press(direction === "rtl" ? "ArrowLeft" : "ArrowRight");
    await expect(
      page.getByRole("menuitem", { name: "Nested action" })
    ).toBeFocused();
    const menus = page.getByRole("menu");
    await expect(menus).toHaveCount(2);
    const openMenus = await menus.all();
    await Promise.all(
      openMenus.map(async (menu) => {
        await expect(menu).toHaveCSS("color-scheme", theme);
        await expect(menu).toHaveCSS("direction", direction);
        assert.equal(
          await menu.evaluate(
            (node, selector) =>
              (
                node.closest(".bezny-dark, .bezny-light") ?? document.body
              ).matches(selector),
            scope
          ),
          true
        );
      })
    );
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

for (const forcedColors of ["none", "active"]) {
  test(`dropdown separator remains visible in ${forcedColors} forced colors`, async (context) => {
    const page = await browser.newPage({ forcedColors });
    context.after(() => page.close());
    await page.goto(`${origin}/test/scroll-lock-browser.html?menuSeparator`);
    await page.getByRole("button", { name: "Open dropdown" }).press("Enter");
    const separator = page.getByRole("separator");
    await expect(separator).toHaveCSS("border-block-start-style", "solid");
    await expect(separator).toHaveCSS("border-block-start-width", "1px");
    const paint = await separator.evaluate((element) => ({
      background: getComputedStyle(element.closest('[role="menu"]'))
        .backgroundColor,
      border: getComputedStyle(element).borderBlockStartColor,
    }));
    assert.notEqual(paint.border, paint.background);
    await page.keyboard.press("ArrowDown");
    await expect(
      page.getByRole("menuitem", { name: "Second action" })
    ).toBeFocused();
  });
}

for (const forcedColors of ["none", "active"]) {
  for (const [
    name,
    triggerRole,
    triggerName,
    key,
    panelRole,
    itemRole,
    itemName,
  ] of [
    [
      "context",
      "button",
      "Context actions",
      "Shift+F10",
      "menu",
      "menuitem",
      "Second action",
    ],
    [
      "select",
      "combobox",
      "Office",
      "Space",
      "listbox",
      "option",
      "Second office",
    ],
  ]) {
    test(`${name} separator remains visible in ${forcedColors} forced colors`, async (context) => {
      const page = await browser.newPage({ forcedColors });
      context.after(() => page.close());
      await page.goto(
        `${origin}/test/scroll-lock-browser.html?groupSeparators`
      );
      await page.getByRole(triggerRole, { name: triggerName }).press(key);
      const separator = page.getByTestId(`${name}-separator`);
      await expect(separator).toHaveCSS("border-block-start-style", "solid");
      await expect(separator).toHaveCSS("border-block-start-width", "1px");
      const paint = await separator.evaluate(
        (element, role) => ({
          background: getComputedStyle(element.closest(`[role="${role}"]`))
            .backgroundColor,
          border: getComputedStyle(element).borderBlockStartColor,
        }),
        panelRole
      );
      assert.notEqual(paint.border, paint.background);
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole(itemRole, { name: itemName })).toBeFocused();
    });
  }
}

for (const forcedColors of ["none", "active"]) {
  test(`icon button keeps a pressed cue in ${forcedColors} forced colors`, async (context) => {
    const page = await browser.newPage({
      forcedColors,
      reducedMotion: "reduce",
    });
    context.after(() => page.close());
    await page.goto(`${origin}/test/scroll-lock-browser.html?iconPressed`);
    const button = page.getByRole("button", {
      exact: true,
      name: "Pin record",
    });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button).toHaveCSS("border-top-style", "solid");
    await button.press("Space");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toHaveCSS("border-top-style", "dashed");
    await expect(button).toBeFocused();
    await button.press("Space");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(button).toHaveCSS("border-top-style", "solid");
  });
}

for (const width of [320, 640]) {
  test(`Shell drawer gives keyboard focus a visible target at ${width}px`, async (context) => {
    const page = await browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 220, width },
    });
    context.after(() => page.close());
    await page.goto(`${origin}/test/scroll-lock-browser.html?shellDrawerFocus`);
    const trigger = page.getByRole("button", { name: "Open navigation" });
    await trigger.press("Enter");
    const nav = page.getByRole("navigation");
    const close = (width === 320 ? nav : page).getByRole("button", {
      name: "Close navigation",
    });
    await expect(close).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      nav.getByRole("link", { exact: true, name: "Destination" })
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

test("Shell preserves hover, current page and keyboard focus cues in forced colors", async (context) => {
  const page = await browser.newPage({
    forcedColors: "active",
    reducedMotion: "reduce",
    viewport: { height: 220, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?shellDrawerFocus`);
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.hover();
  await expect(trigger).toHaveCSS("border-top-style", "dashed");
  await trigger.press("Enter");
  const nav = page.getByRole("navigation");
  const close = nav.getByRole("button", { name: "Close navigation" });
  await close.hover();
  await expect(close).toHaveCSS("border-top-style", "dashed");
  const destination = nav.getByRole("link", {
    exact: true,
    name: "Destination",
  });
  const current = nav.getByRole("link", { name: "Current destination" });
  await destination.hover();
  await expect(destination).toHaveCSS("outline-style", "dashed");
  await expect(destination).toHaveCSS("text-decoration-line", "none");
  await expect(current).toHaveCSS("text-decoration-line", "underline");
  await page.keyboard.press("Tab");
  await expect(destination).toBeFocused();
  await expect(destination).toHaveCSS("outline-style", "auto");
});

test("invalid checkbox and radio keep a distinct cue in forced colors", async (context) => {
  const page = await browser.newPage({ forcedColors: "active" });
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?invalidCheckables`);
  const checkbox = page.getByRole("checkbox", {
    exact: true,
    name: "Invalid checkbox",
  });
  const radio = page.getByRole("radio", { exact: true, name: "Invalid radio" });
  await expect(
    page.getByRole("checkbox", { exact: true, name: "Valid checkbox" })
  ).toHaveCSS("border-top-style", "solid");
  await expect(
    page.getByRole("radio", { exact: true, name: "Valid radio" })
  ).toHaveCSS("border-top-style", "solid");
  await expect(checkbox).toHaveCSS("border-top-style", "dashed");
  await expect(radio).toHaveCSS("border-top-style", "dashed");
  await expect(radio).toBeChecked();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(checkbox).toBeFocused();
  await expect(checkbox).toHaveCSS("outline-style", "auto");
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await expect(checkbox).toHaveCSS("border-top-style", "dashed");
  await page.keyboard.press("Tab");
  await expect(radio).toBeFocused();
  await expect(radio).toHaveCSS("outline-style", "auto");
});

for (const reducedMotion of ["no-preference", "reduce"]) {
  test(`dropdown entry respects ${reducedMotion} motion preference`, async (context) => {
    const page = await browser.newPage({ reducedMotion });
    context.after(() => page.close());
    await page.goto(`${origin}/test/scroll-lock-browser.html`);
    const trigger = page.getByRole("button", { name: "Open dropdown" });
    await trigger.press("Enter");
    await expect(page.getByRole("menu")).toHaveCSS(
      "animation-duration",
      reducedMotion === "reduce" ? "0s" : "0.12s"
    );
    await expect(
      page.getByRole("menuitem", { name: "Dropdown action" })
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

test("Escape immediately after nested dialog autofocus closes only the inner layer", async (context) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?nestedDialogs`);
  await page.getByRole("button", { name: "Open outer" }).press("Enter");
  const outer = page.getByRole("dialog", {
    includeHidden: true,
    name: "Outer dialog",
  });
  const innerTrigger = outer.getByRole("button", {
    includeHidden: true,
    name: "Open inner",
  });
  await innerTrigger.press("Enter");
  const inner = page.getByRole("alertdialog");
  await expect(
    inner.getByRole("button", { name: "Close inner" })
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(inner).toHaveCount(0);
  await expect(outer).toBeVisible();
  await expect(innerTrigger).toBeFocused();
});

for (const direction of ["ltr", "rtl"]) {
  test(`short scroll-lock fixture exposes pointer and wheel targets (${direction})`, async (context) => {
    const page = await browser.newPage({
      viewport: { height: 256, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(`${origin}/test/scroll-lock-browser.html`);
    await page.locator("html").evaluate((element, value) => {
      element.dir = value;
    }, direction);
    const scrollProbe = page.getByRole("region", {
      name: "Background scrolling",
    });
    await scrollProbe.hover();
    await page.mouse.wheel(0, 60);
    await expect
      .poll(() => scrollProbe.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0);
    await page
      .getByRole("button", { name: "Modeless row" })
      .click({ button: "right" });
    await expect(page.getByRole("menu")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    const popover = page.getByRole("button", { name: "Open popover" });
    await popover.click();
    await expect(
      page.getByRole("button", { name: "Popover action" })
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(popover).toBeFocused();
  });
}

for (const [direction, itemAligned] of [
  ["ltr", false],
  ["rtl", false],
  ["ltr", true],
  ["rtl", true],
]) {
  test(`Select wraps long labels without horizontal clipping (${direction}, item aligned: ${itemAligned})`, async (context) => {
    const page = await browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(
      `${origin}/test/scroll-lock-browser.html?longSelect&direction=${direction}${itemAligned ? "&itemAligned" : ""}`
    );
    await page.locator("html").evaluate((html, dir) => {
      html.dir = dir;
      html.style.fontSize = "200%";
    }, direction);
    const trigger = page.getByRole("combobox", { name: "Choose item" });
    const text = "TranslatedChoice".repeat(16);
    await expect(trigger).toHaveText(text);
    assert.ok(
      await trigger.evaluate((element) => {
        const { left, right } = element.getBoundingClientRect();
        return (
          left >= 0 &&
          right <= innerWidth &&
          element.scrollWidth === element.clientWidth
        );
      })
    );
    await trigger.press("Enter");
    const list = page.getByRole("listbox");
    const selected = list.getByRole("option", { name: text });
    await expect(selected).toBeFocused();
    assert.ok(
      await list.evaluate((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const option = element.querySelector('[role="option"]');
        return (
          left >= -1 &&
          right <= innerWidth + 1 &&
          top >= -1 &&
          bottom <= innerHeight + 1 &&
          option &&
          option.scrollWidth === option.clientWidth
        );
      })
    );
    const viewport = list.locator("[data-radix-select-viewport]");
    await expect(viewport).toHaveCSS("padding", "0px");
    await viewport.hover();
    const lastLineOffset = () =>
      selected.evaluate((element) => {
        const scroller = element.closest("[data-radix-select-viewport]");
        const label = element.querySelector("[id]");
        if (!scroller || !label) {
          throw new Error("Missing viewport or selected label");
        }
        const range = document.createRange();
        range.selectNodeContents(label);
        const lastLine = [...range.getClientRects()].at(-1);
        if (!lastLine) {
          throw new Error("Missing rendered label text");
        }
        const bounds = scroller.getBoundingClientRect();
        if (lastLine.bottom > bounds.bottom + 1) {
          return Math.ceil(lastLine.bottom - bounds.bottom);
        }
        if (lastLine.top < bounds.top - 1) {
          return Math.floor(lastLine.top - bounds.top);
        }
        return 0;
      });
    await expect
      .poll(async () => {
        const delta = await lastLineOffset();
        if (delta !== 0) {
          await page.mouse.wheel(0, delta);
        }
        return delta;
      })
      .toBe(0);
    await page.keyboard.press("ArrowDown");
    await expect(
      list.getByRole("option", { name: "Second choice" })
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveText("Second choice");
    await expect(trigger).toBeFocused();
  });
}

test("polymorphic Button activates once on Space release", async (context) => {
  const page = await browser.newPage();
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?buttonKeys`);
  const button = page.getByRole("button", { name: "Polymorphic action" });
  const completed = page.getByRole("status", { name: "Completed actions" });
  await button.focus();
  await page.keyboard.down("Space");
  await page.keyboard.down("Space");
  await expect(completed).toHaveText("0");
  await page.keyboard.up("Space");
  await expect(completed).toHaveText("1");
  await page.keyboard.down("Space");
  await page.keyboard.press("Tab");
  await expect(button).not.toBeFocused();
  await page.keyboard.up("Space");
  await expect(completed).toHaveText("1");
  await button.press("Enter");
  await expect(completed).toHaveText("2");
});

test("radio keys follow HTML direction inside and outside filter portals", async (context) => {
  const page = await browser.newPage();
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?radioDirection`);
  await page.locator("html").evaluate((html) => {
    html.dir = "rtl";
  });
  const documentGroup = page.getByRole("radiogroup", {
    name: "Document direction",
  });
  const islandGroup = page.getByRole("radiogroup", {
    name: "Island direction",
  });
  await expect(documentGroup).toHaveAttribute("dir", "rtl");
  await expect(islandGroup).toHaveAttribute("dir", "ltr");
  await documentGroup.getByRole("radio", { name: "First option" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    documentGroup.getByRole("radio", { name: "Second option" })
  ).toBeChecked();
  await islandGroup.getByRole("radio", { name: "First option" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    islandGroup.getByRole("radio", { name: "Second option" })
  ).toBeChecked();
  await page.getByRole("button", { name: /Category/u }).press("Enter");
  const panel = page.getByRole("dialog");
  await expect(panel).toHaveAttribute("dir", "ltr");
  await page.locator("#direction-island").evaluate((island) => {
    island.dir = "rtl";
  });
  await expect(panel).toHaveAttribute("dir", "rtl");
  await expect(panel.getByRole("radiogroup")).toHaveAttribute("dir", "rtl");
  await panel.getByRole("radio", { name: "First option" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(
    page.getByRole("button", { name: /Category: Second option/u })
  ).toBeFocused();
});

test("a short Popover scrolls long content without clipping its arrow", async (context) => {
  const page = await browser.newPage({ viewport: { height: 240, width: 320 } });
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?longPopover`);
  const trigger = page.getByRole("button", { name: "Open popover" });
  await trigger.press("Enter");
  const panel = page.getByRole("dialog", { name: "Popover details" });
  await expect(
    panel.getByRole("button", { name: "Popover action" })
  ).toBeFocused();
  assert.ok(
    await panel.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return (
        rect.top >= 0 &&
        rect.bottom <= innerHeight + 1 &&
        element.scrollHeight > element.clientHeight &&
        element.scrollWidth === element.clientWidth
      );
    })
  );
  assert.ok(
    await panel.getByTestId("popover-arrow").evaluate((arrow) => {
      const rect = arrow.getBoundingClientRect();
      return document
        .elementsFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        .includes(arrow);
    })
  );
  await page.keyboard.press("Tab");
  const finalAction = panel.getByRole("button", { name: "Final action" });
  await expect(finalAction).toBeFocused();
  await expect(finalAction).toBeInViewport({ ratio: 1 });
  assert.ok(await panel.evaluate((element) => element.scrollTop > 0));
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

for (const [direction, boundary] of [
  ["ltr", false],
  ["rtl", false],
  ["ltr", true],
  ["rtl", true],
]) {
  test(`dropdown submenu stays readable (${direction}, ${boundary ? "custom boundary" : "viewport"})`, async (context) => {
    const page = await browser.newPage({
      viewport: { height: 500, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(
      `${origin}/test/scroll-lock-browser.html?longSubmenu&direction=${direction}${boundary ? "&menuBoundary" : ""}`
    );
    const trigger = page.getByRole("button", { name: "Open dropdown" });
    await trigger.press("Enter");
    const subTrigger = page.getByRole("menuitem", { name: "More actions" });
    await page.keyboard.press("End");
    await expect(subTrigger).toBeFocused();
    await page.keyboard.press(direction === "ltr" ? "ArrowRight" : "ArrowLeft");
    const submenu = page.getByRole("menu", { name: "More actions" });
    const action = submenu.getByRole("menuitem", {
      name: "Apply additional changes",
    });
    await expect(action).toBeFocused();
    await expect(submenu).toHaveCSS("padding-inline-start", "4px");
    await expect(action).toHaveCSS("padding-inline-start", "8px");
    await expect(action).toHaveCSS("padding-block-start", "6px");
    const geometry = await submenu.evaluate((element) => {
      const { left, right, width } = element.getBoundingClientRect();
      const region = document
        .querySelector("#menu-boundary")
        ?.getBoundingClientRect();
      const start = region ? region.left + 4 : 0;
      const end = region ? region.right - 4 : innerWidth;
      return {
        available: getComputedStyle(element).getPropertyValue(
          "--submenu-available-width"
        ),
        clientWidth: element.clientWidth,
        end,
        left,
        limit: getComputedStyle(element).getPropertyValue(
          "--submenu-width-limit"
        ),
        portal: Boolean(element.closest("#menu-boundary")),
        right,
        scrollWidth: element.scrollWidth,
        start,
        width,
      };
    });
    assert.ok(
      (!boundary || geometry.portal) &&
        geometry.width >=
          (boundary ? geometry.end - geometry.start - 1 : 100) &&
        geometry.left >= geometry.start - 1 &&
        geometry.right <= geometry.end + 1 &&
        geometry.scrollWidth === geometry.clientWidth,
      JSON.stringify(geometry)
    );
    await page.keyboard.press(direction === "ltr" ? "ArrowLeft" : "ArrowRight");
    await expect(subTrigger).toBeFocused();
    await page.keyboard.press(direction === "ltr" ? "ArrowRight" : "ArrowLeft");
    await expect(action).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("status", { name: "Completed actions" })
    ).toHaveText("1");
    await expect(trigger).toBeFocused();
    await page.reload();
    await trigger.click();
    await subTrigger.click();
    await expect(subTrigger).toHaveAttribute("aria-expanded", "true");
    await expect(action).toBeVisible();
    await action.click({ timeout: 5000 });
    await expect(
      page.getByRole("status", { name: "Completed actions" })
    ).toHaveText("1");
  });
}

test("long menu items fit and retain keyboard highlight in forced colors", async (context) => {
  const page = await browser.newPage({
    forcedColors: "active",
    viewport: { height: 500, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(`${origin}/test/scroll-lock-browser.html?longMenu`);
  await page.locator("html").evaluate((element) => {
    element.dir = "rtl";
  });
  const item = page.getByRole("menuitem", {
    name: "TranslatedIdentifier".repeat(12),
  });
  const checkItem = async () => {
    await expect(item).toBeFocused();
    await expect(item).toHaveCSS("outline-style", "solid");
    const menu = page.getByRole("menu");
    assert.equal(
      await menu.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return (
          element.scrollWidth === element.clientWidth &&
          bounds.left >= 0 &&
          bounds.right <= innerWidth
        );
      }),
      true
    );
  };
  await page.getByRole("button", { name: "Modeless row" }).press("Shift+F10");
  await checkItem();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open dropdown" }).press("ArrowDown");
  await checkItem();
});
for (const reducedMotion of ["reduce", "no-preference"]) {
  test(`legacy forceMount does not isolate closed dialogs (${reducedMotion})`, async (context) => {
    const page = await browser.newPage({ reducedMotion });
    context.after(() => page.close());
    await page.goto(`${origin}/test/scroll-lock-browser.html?persistModal`);
    const dialog = page.getByRole("dialog", { includeHidden: true });
    const alert = page.getByRole("alertdialog", { includeHidden: true });
    await expect(dialog).toHaveCount(0);
    await expect(alert).toHaveCount(0);
    const openDialog = page.getByRole("button", { name: "Open dialog" });
    await openDialog.press("Enter");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(openDialog).toBeFocused();
    const openAlert = page.getByRole("button", { name: "Open alert" });
    await openAlert.press("Enter");
    await expect(alert).toBeVisible();
    const cancel = page.getByRole("button", { name: "Cancel change" });
    await expect(cancel).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(alert).toHaveCount(0);
    await expect(openAlert).toBeFocused();
    assert.equal(
      await page
        .locator("body")
        .evaluate((element) => getComputedStyle(element).overflowY),
      "visible"
    );
  });
}
for (const direction of ["ltr", "rtl"]) {
  test(`long modal copy wraps and its final control remains reachable (${direction})`, async (context) => {
    const page = await browser.newPage({
      reducedMotion: "reduce",
      viewport: { height: 400, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(
      `${origin}/test/scroll-lock-browser.html?persistModal&longModal`
    );
    await page.locator("html").evaluate((element, dir) => {
      element.dir = dir;
    }, direction);
    const checkPanel = async (role, trigger, finalAction) => {
      const open = page.getByRole("button", { name: trigger });
      await open.press("Enter");
      const panel = page.getByRole(role);
      await expect(panel).toHaveAccessibleName("DocumentIdentifier".repeat(18));
      assert.equal(
        await panel.evaluate(
          (element) =>
            element.scrollWidth === element.clientWidth &&
            element.scrollHeight > element.clientHeight
        ),
        true
      );
      await page.keyboard.press("Tab");
      await expect(
        panel.getByRole("button", { name: finalAction })
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(open).toBeFocused();
    };
    await checkPanel("dialog", "Open dialog", "Close dialog");
    await checkPanel("alertdialog", "Open alert", "Cancel change");
  });
}
const sample = (page) =>
  page.evaluate(() => {
    const probe = document
      .querySelector("#width-probe")
      .getBoundingClientRect();
    const header = document
      .querySelector("#fixed-header")
      .getBoundingClientRect();
    return {
      background: document.querySelector("#background-scroll").scrollTop,
      client: document.documentElement.clientWidth,
      headerLeft: header.left,
      headerWidth: header.width,
      left: probe.left,
      rootWidth: document.documentElement.getBoundingClientRect().width,
      scroll: scrollY,
      viewport: innerWidth,
      width: probe.width,
    };
  });
const assertLayout = (before, during, locked = false) => {
  for (const key of [
    "scroll",
    "rootWidth",
    "width",
    "left",
    "headerWidth",
    "headerLeft",
  ]) {
    assert.equal(during[key], before[key], `Changed ${key} while locked`);
  }
  // HTML clientWidth reports viewport width when the scrollbar is hidden;
  // physical root/content geometry must still retain its original gutter.
  assert.equal(during.client, locked ? during.viewport : before.client);
};
const checkPrimitive = async (page, trigger, popup, triggerRole = "button") => {
  await page.getByRole(triggerRole, { exact: true, name: trigger }).click();
  await expect(page.getByRole(popup)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute(
    "data-bezny-scroll-locked",
    ""
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole(popup)).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-bezny-scroll-locked"
  );
};

for (const fixture of [
  { direction: "ltr", name: "classic scrollbar LTR", rootClass: "" },
  { direction: "rtl", name: "classic scrollbar RTL", rootClass: "" },
  {
    direction: "ltr",
    name: "existing two-edge gutter",
    rootClass: "both-gutters",
  },
  { direction: "ltr", name: "no scrollbar", rootClass: "short-document" },
]) {
  test(`preserves modal scroll locking without injected styles: ${fixture.name}`, async () => {
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { height: 800, width: 1000 },
    });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(({ direction, rootClass }) => {
        window.scrollLockViolations = [];
        window.scrollLockInsertedStyles = 0;
        window.scrollLockWheels = [];
        window.scrollLockTouches = [];
        // Observe after all event listeners, not at a microtask checkpoint between callbacks.
        document.addEventListener("wheel", (event) =>
          setTimeout(
            () => window.scrollLockWheels.push(event.defaultPrevented),
            0
          )
        );
        document.addEventListener("touchmove", (event) =>
          setTimeout(
            () =>
              window.scrollLockTouches.push({
                cancelable: event.cancelable,
                prevented: event.defaultPrevented,
              }),
            0
          )
        );
        document.addEventListener("securitypolicyviolation", (event) =>
          window.scrollLockViolations.push(event.effectiveDirective)
        );
        document.addEventListener("DOMContentLoaded", () => {
          document.documentElement.dir = direction;
          document.documentElement.className = rootClass;
        });
        new MutationObserver((records) => {
          for (const record of records) {
            for (const node of record.addedNodes) {
              if (node instanceof Element) {
                window.scrollLockInsertedStyles +=
                  Number(node.tagName === "STYLE") +
                  node.querySelectorAll("style").length;
              }
            }
          }
        }).observe(document, { childList: true, subtree: true });
      }, fixture);
      const response = await page.goto(
        `${origin}/test/scroll-lock-browser.html`
      );
      assert.equal(response.status(), 200);
      assert.ok(
        !response.headers()["content-security-policy"].includes("unsafe-")
      );
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex, nofollow"
      );
      const row = page.locator('[data-selection-id="fixture-row"]');
      await expect(row).toBeVisible();
      await page.evaluate(() => scrollTo(0, 150));
      const before = await sample(page);
      if (fixture.rootClass === "short-document") {
        assert.equal(before.client, 1000);
      } else {
        assert.ok(
          before.client < 1000,
          "Classic scrollbar/gutter prerequisite missing"
        );
      }
      await row.focus();
      await row.press("Shift+F10");
      const menu = page.getByRole("menu");
      await expect(menu).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute(
        "data-bezny-scroll-locked",
        ""
      );
      await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
      assertLayout(before, await sample(page), true);
      if (fixture.rootClass === "short-document") {
        await expect(page.locator("html")).not.toHaveAttribute(
          "data-bezny-scrollbar-gutter"
        );
      }
      await page.mouse.move(650, 450);
      await page.mouse.wheel(0, 300);
      const background = await page.locator("#background-scroll").boundingBox();
      assert.ok(background);
      await page.mouse.move(background.x + 50, background.y + 50);
      await page.mouse.wheel(0, 300);
      await expect
        .poll(() => page.evaluate(() => window.scrollLockWheels.slice(0, 2)))
        .toEqual([true, true]);
      // A touch outside a context menu can dismiss it. Exercise containment at
      // the menu's top scroll boundary while it remains open instead.
      const touchBox = await menu.boundingBox();
      assert.ok(touchBox);
      const touch = await context.newCDPSession(page);
      const touchX = touchBox.x + touchBox.width / 2;
      const touchY = touchBox.y + 30;
      await touch.send("Input.dispatchTouchEvent", {
        touchPoints: [{ id: 1, x: touchX, y: touchY }],
        type: "touchStart",
      });
      await touch.send("Input.dispatchTouchEvent", {
        touchPoints: [{ id: 1, x: touchX, y: touchY + 60 }],
        type: "touchMove",
      });
      await touch.send("Input.dispatchTouchEvent", {
        touchPoints: [],
        type: "touchEnd",
      });
      await expect
        .poll(() => page.evaluate(() => window.scrollLockTouches))
        .toContainEqual({ cancelable: true, prevented: true });
      await touch.detach();
      await expect(menu).toBeVisible();
      assertLayout(before, await sample(page), true);
      const contained = await sample(page);
      assert.equal(contained.background, before.background);
      const box = await menu.boundingBox();
      assert.ok(box);
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.wheel(0, 100);
      await expect
        .poll(() => menu.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(0);
      await menu.evaluate((element) => {
        element.scrollTop = 0;
      });
      await page
        .getByRole("menuitem", { exact: true, name: "Action 1" })
        .click();
      await expect(menu).toHaveCount(0);
      await expect(
        page.getByRole("status", { name: "Completed actions" })
      ).toHaveText("1");
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-bezny-scroll-locked"
      );
      await expect(row).toBeFocused();
      assertLayout(before, await sample(page));
      await page.mouse.move(background.x + 50, background.y + 50);
      await page.mouse.wheel(0, 300);
      await expect
        .poll(() =>
          page
            .locator("#background-scroll")
            .evaluate((element) => element.scrollTop)
        )
        .toBeGreaterThan(before.background);

      await row.click({ button: "right" });
      await expect(menu).toBeVisible();
      await page.mouse.click(650, 450);
      await expect(menu).toHaveCount(0);
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-bezny-scroll-locked"
      );

      await page
        .getByRole("button", { exact: true, name: "Open dialog" })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Nested lock" })
      ).toBeVisible();
      await page
        .getByRole("button", { exact: true, name: "Nested row" })
        .focus();
      await page.keyboard.press("Shift+F10");
      await expect(menu).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await expect(page.locator("html")).toHaveAttribute(
        "data-bezny-scroll-locked",
        ""
      );
      await expect(
        page.getByRole("button", { exact: true, name: "Nested row" })
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-bezny-scroll-locked"
      );
      await expect(
        page.getByRole("button", { exact: true, name: "Open dialog" })
      ).toBeFocused();

      await checkPrimitive(page, "Open dropdown", "menu");
      await checkPrimitive(page, "Open popover", "dialog");
      await checkPrimitive(page, "Choose item", "listbox", "combobox");
      await page
        .getByRole("button", { exact: true, name: "Modeless row" })
        .click({ button: "right" });
      await expect(menu).toBeVisible();
      await expect(page.locator("html")).not.toHaveAttribute(
        "data-bezny-scroll-locked"
      );
      await page.keyboard.press("Escape");
      assert.deepEqual(errors, []);
      assert.deepEqual(
        await page.evaluate(() => window.scrollLockViolations),
        []
      );
      assert.equal(
        await page.evaluate(() => window.scrollLockInsertedStyles),
        0
      );
      await expect(page.locator("style")).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}
