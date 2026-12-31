/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals, vitest/prefer-each -- Native built-public-entrypoint error-focus regression matrix. */
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { expect } from "@playwright/test";

import { startComponentBrowser } from "../../base/test/component-browser-server.mjs";

const fixture = await startComponentBrowser("form-error-focus-browser", {
  root: fileURLToPath(new URL("..", import.meta.url)),
  spa: true,
});
test.after(fixture.close);

test("forced colors show keyboard focus on the form and palette", async (context) => {
  const page = await fixture.browser.newPage({ forcedColors: "active" });
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents/create`);
  const labels = await page.evaluate(() => window.formErrorFocus.labels);
  const palette = page.getByRole("button", {
    exact: true,
    name: labels.palette,
  });
  await page.keyboard.press("Tab");
  await expect(palette).toBeFocused();
  await expect(palette).toHaveCSS("outline-style", "auto");
  await page.keyboard.press("Tab");
  const title = page.getByRole("textbox", { exact: true, name: "Title" });
  await expect(title).toBeFocused();
  await expect(title.locator("..")).toHaveCSS("outline-style", "auto");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  const search = page.getByRole("combobox");
  await expect(search).toBeFocused();
  await expect(search.locator("..")).toHaveCSS("outline-style", "auto");
});

test("a crowded header keeps every tab stop in view at 320 pixels", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 720, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents/create?crowdedHeader&language=ar`
  );
  const header = page.getByRole("banner");
  await expect(header.getByRole("button")).toHaveCount(4);
  /* oxlint-disable eslint/no-await-in-loop -- Tab must advance serially through the header. */
  for (let index = 0; index < 4; index += 1) {
    await page.keyboard.press("Tab");
    const focused = header.locator(":focus");
    await expect(focused).toBeFocused();
    const box = await focused.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 320);
  }
  /* oxlint-enable eslint/no-await-in-loop */
});

test("nested navigation uses compact disclosure rows in the RTL sidebar", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 720, width: 640 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents/create?crowdedHeader&language=ar`
  );
  await page.getByRole("banner").getByRole("button").first().click();
  const sidebar = page.getByRole("navigation");
  const group = sidebar.getByRole("button", {
    name: "Internal reference documents",
  });
  await expect(group).toHaveAttribute("aria-expanded", "true");
  await expect(group).toHaveAttribute("data-current-branch", "");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(group).toHaveCSS("text-decoration-line", "underline");
  await page.emulateMedia({ forcedColors: "none" });
  await expect(sidebar.getByRole("list").first()).toHaveCSS(
    "border-top-width",
    "0px"
  );
  const link = sidebar.getByRole("link", { name: "Documents" });
  await expect(link).toHaveAttribute("data-current-collection", "");
  await expect(link).not.toHaveAttribute("aria-current", "page");
  await expect(sidebar).toHaveCSS("padding-inline-start", "0px");
  await expect(sidebar).toHaveCSS("padding-inline-end", "0px");
  const boxes = await Promise.all([group.boundingBox(), link.boundingBox()]);
  assert.ok(boxes.every(Boolean));
  assert.ok(Math.abs(boxes[0].width - boxes[1].width) < 1);
  assert.equal(
    await sidebar.evaluate(
      (element) => element.scrollWidth === element.clientWidth
    ),
    true
  );
});

for (const language of ["en", "ar"]) {
  test(`page heading and actions reflow at 320 pixels (${language})`, async (context) => {
    const page = await fixture.browser.newPage({
      viewport: { height: 720, width: 320 },
    });
    context.after(() => page.close());
    await page.goto(
      `${new URL(fixture.url).origin}/documents?longHeading&language=${language}`
    );
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    const publish = main.getByRole("button", { name: "Publish" });
    await publish.focus();
    await expect(publish).toBeFocused();
    assert.equal(
      await main.evaluate(
        (element) => element.scrollWidth === element.clientWidth
      ),
      true
    );
  });
}

test("the palette shows full command labels and the selected option in forced colors", async (context) => {
  const page = await fixture.browser.newPage({
    forcedColors: "active",
    viewport: { height: 720, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents/1?longCommand`);
  const labels = await page.evaluate(() => window.formErrorFocus.labels);
  await page
    .getByRole("button", { exact: true, name: labels.palette })
    .press("Enter");
  const search = page.getByRole("combobox");
  await search.fill("CommandIdentifier");
  const option = page.getByRole("option", {
    name: "CommandIdentifier".repeat(15),
  });
  await expect(option).toHaveAttribute("aria-selected", "true");
  await expect(option).toHaveCSS("outline-style", "solid");
  assert.equal(
    await option.evaluate(
      (element) => element.scrollWidth === element.clientWidth
    ),
    true
  );
});

test("an RTL field wraps its label and help without losing the accessible description", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 720, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents/create?longField&language=ar`
  );
  const field = page.getByRole("textbox", {
    name: "DocumentIdentifier".repeat(15),
  });
  await expect(field).toHaveAccessibleDescription(
    "DocumentExplanation".repeat(15)
  );
  await field.focus();
  await expect(field).toBeFocused();
  assert.equal(
    await page
      .getByRole("main")
      .evaluate((element) => element.scrollWidth === element.clientWidth),
    true
  );
});

test("successful detail deletion focuses the collection heading", async (context) => {
  const page = await fixture.browser.newPage({ reducedMotion: "reduce" });
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents/1?deleteRetry`);
  await page.getByRole("button", { name: "Actions" }).press("Enter");
  await page.getByRole("menuitem", { name: "Delete" }).press("Enter");
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Delete" }).press("Enter");
  await expect(dialog.getByRole("status")).toHaveText("Deleting records…");
  await page.evaluate(() => window.formErrorFocus.resolveDelete());
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("heading", { exact: true, name: "Documents" })
  ).toBeFocused();
  await expect(page.getByText("No records found.")).toBeVisible();
});

test("bulk deletion keeps its warning visible while the keyboard scrolls the preview", async (context) => {
  const page = await fixture.browser.newPage({
    reducedMotion: "reduce",
    viewport: { height: 700, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents?deleteRetry&clearSelectionFocus`
  );
  await page.locator("html").evaluate((element) => {
    element.style.fontSize = "200%";
  });
  await page
    .getByRole("checkbox", { exact: true, name: "Select Second document" })
    .press("Space");
  await page.getByRole("button", { name: "Selection actions" }).press("Enter");
  await page
    .getByRole("menuitem", { name: "Delete selected (1)" })
    .press("Enter");
  const dialog = page.getByRole("alertdialog");
  const preview = dialog.getByRole("region", {
    name: "Selected records preview",
  });
  const warning = dialog.getByText(
    "Selected for deletion: 1. This cannot be undone."
  );
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  const confirm = dialog.getByRole("button", { name: "Delete" });
  await expect(preview).toHaveText("Second document");
  await preview.evaluate((element) => {
    element.textContent = "LongRecordName".repeat(150);
  });
  await expect(cancel).toBeFocused();
  await expect(warning).toBeInViewport({ ratio: 1 });
  await expect(confirm).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Shift+Tab");
  await expect(preview).toBeFocused();
  await page.keyboard.press("End");
  await expect
    .poll(() => preview.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await expect(warning).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("status")).toHaveText("Deleting records…");
  await page.evaluate(() => window.formErrorFocus.resolveDelete());
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("heading", { exact: true, name: "Documents" })
  ).toBeFocused();
  await expect(
    page.getByRole("group", { name: "Selected records" })
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { exact: true, name: "Second document" })
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { exact: true, name: "Document" })
  ).toBeVisible();
});

test("a rejected keyboard deletion restores focus for one retry", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 700, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents/1?deleteRetry`);
  await page.getByRole("button", { name: "Actions" }).press("Enter");
  await page.getByRole("menuitem", { name: "Delete" }).press("Enter");
  const dialog = page.getByRole("alertdialog");
  const confirm = dialog.getByRole("button", { name: "Delete" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("status")).toHaveText("Deleting records…");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => window.formErrorFocus.deletes()), 1);
  await page.evaluate(() => window.formErrorFocus.rejectDelete());
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("status")).toHaveText("Deleting records…");
  assert.equal(await page.evaluate(() => window.formErrorFocus.deletes()), 2);
  await page.evaluate(() => window.formErrorFocus.rejectDelete());
  await expect(dialog.getByRole("alert")).toBeVisible();
});

const assertUnobscured = async (target) => {
  await expect(target).toBeFocused();
  assert.equal(
    await target.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return element.contains(
        document.elementFromPoint(
          rect.x + rect.width / 2,
          rect.y + rect.height / 2
        )
      );
    }),
    true
  );
};

test("a tall selection bar does not cover keyboard targets at 320px", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 700, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(`${new URL(fixture.url).origin}/documents?deleteRetry`);
  await page
    .getByRole("checkbox", { exact: true, name: "Select Document" })
    .click();
  await page.locator("html").evaluate((element) => {
    element.style.fontSize = "200%";
  });
  const bar = page.getByRole("group", {
    exact: true,
    name: "Selected records",
  });
  await expect(bar).toHaveCSS("position", "fixed");
  assert.equal(
    await bar.evaluate((element) => {
      const { left, right, bottom } = element.getBoundingClientRect();
      return (
        Math.abs(left + right - innerWidth) < 1 &&
        bottom <= innerHeight &&
        bottom > innerHeight - 40
      );
    }),
    true
  );
  await bar.locator("[aria-live]").evaluate((element) => {
    element.textContent = "LocalizedSelectionCount".repeat(15);
    const alert = document.createElement("span");
    alert.setAttribute("role", "alert");
    alert.textContent = "LocalizedSelectionFailure".repeat(15);
    element.parentElement?.append(alert);
  });
  const actions = bar.getByRole("button", { name: "Selection actions" });
  const clear = bar.getByRole("button", { name: "Clear selection" });
  await actions.focus();
  await assertUnobscured(actions);
  await page.keyboard.press("Tab");
  await assertUnobscured(clear);
  await page.keyboard.press("Tab");
  await assertUnobscured(page.getByRole("group", { name: "Item 1" }));
  await page.keyboard.press("Tab");
  await assertUnobscured(
    page.getByRole("checkbox", { exact: true, name: "Deselect Document" })
  );
  assert.equal(
    await bar.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return (
        element.scrollWidth === element.clientWidth &&
        rect.left >= 0 &&
        rect.right <= innerWidth
      );
    }),
    true
  );
});

test("clearing a selection returns keyboard focus to a previously selected row", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 700, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents?clearSelectionFocus`
  );
  await page
    .getByRole("checkbox", { exact: true, name: "Select Second document" })
    .press("Space");
  const bar = page.getByRole("group", {
    exact: true,
    name: "Selected records",
  });
  await bar.getByRole("button", { name: "Clear selection" }).press("Enter");
  await expect(bar).toHaveCount(0);
  await assertUnobscured(
    page.getByRole("group", { exact: true, name: "Item 2" })
  );
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("checkbox", { exact: true, name: "Select Second document" })
  ).toBeFocused();
});

test("a long logout failure can be read by keyboard without resizing the header", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 360, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents?logoutRetry&crowdedHeader&language=ar`
  );
  const labels = await page.evaluate(() => window.formErrorFocus.labels);
  const trigger = page.getByRole("button", {
    exact: true,
    name: labels.account,
  });
  const banner = page.getByRole("banner", { includeHidden: true });
  const before = await banner.boundingBox();
  await trigger.press("Enter");
  const menu = page.getByRole("menu", { name: labels.account });
  const logout = menu.getByRole("menuitem", { name: labels.logout });
  await logout.press("Enter");
  await expect(logout).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  assert.equal(
    await page.evaluate(() => window.formErrorFocus.logoutAttempts()),
    1
  );
  await page.evaluate(() => window.formErrorFocus.rejectLogout());
  const alert = menu.getByRole("alert");
  await expect(alert).toHaveText(labels.logoutError);
  await expect(logout).toBeFocused();
  assert.deepEqual(await banner.boundingBox(), before);
  await alert.locator(":scope > *").evaluate((element) => {
    element.textContent = `${element.textContent} `.repeat(15);
  });
  assert.ok(
    await menu.evaluate(
      (element) => element.scrollHeight > element.clientHeight
    )
  );
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => menu.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  await page.keyboard.press("PageDown");
  await expect
    .poll(() =>
      alert.evaluate((element) => {
        const bounds = element
          .closest('[role="menu"]')
          ?.getBoundingClientRect();
        return Boolean(
          bounds && element.getBoundingClientRect().bottom <= bounds.bottom
        );
      })
    )
    .toBe(true);
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  await expect
    .poll(() => menu.evaluate((element) => element.scrollTop))
    .toBe(0);
  await expect(logout).toBeFocused();
  await page.keyboard.press("Enter");
  assert.equal(
    await page.evaluate(() => window.formErrorFocus.logoutAttempts()),
    2
  );
  await page.evaluate(() => window.formErrorFocus.resolveLogout());
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("action progress and completion preserve a keyboard dismissal", async (context) => {
  const page = await fixture.browser.newPage({
    viewport: { height: 700, width: 320 },
  });
  context.after(() => page.close());
  await page.goto(
    `${new URL(fixture.url).origin}/documents/1?actionCompletion`
  );
  const actions = page.getByRole("button", { name: "Actions" });
  await actions.press("Enter");
  await page.getByRole("menuitem", { name: "Revise" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Revise" });
  await dialog.getByRole("textbox", { name: "Title" }).fill("Updated title");
  await dialog.getByRole("button", { name: "Revise" }).press("Enter");
  const status = dialog.getByRole("status");
  await expect(status).toHaveText("Running action…");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await page.evaluate(() => window.formErrorFocus.resolve());
  await expect(status).toHaveText("Revision applied.");
  const done = dialog.getByRole("button", { name: "Done" });
  await expect(done).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(actions).toBeFocused();
});

for (const theme of ["light", "dark"]) {
  for (const direction of ["ltr", "rtl"]) {
    for (const view of ["create", "edit", "action"]) {
      for (const entrypoint of view === "action"
        ? ["button"]
        : ["button", "palette"]) {
        test(`error focus ${theme} ${direction} ${view} ${entrypoint}`, async (context) => {
          const page = await fixture.browser.newPage({
            viewport: { height: 844, width: 390 },
          });
          context.after(() => page.close());
          const errors = [];
          page.on("pageerror", (error) => errors.push(error.message));
          const paths = {
            action: "/documents/1",
            create: "/documents/create",
            edit: "/documents/1/edit",
          };
          await page.goto(
            `${new URL(fixture.url).origin}${paths[view]}?theme=${theme}&language=${direction === "rtl" ? "ar" : "en"}`
          );
          const labels = await page.evaluate(
            () => window.formErrorFocus.labels
          );
          if (view === "action") {
            await page
              .getByRole("button", { exact: true, name: labels.palette })
              .click();
            await page
              .getByRole("option", { exact: true, name: "Revise" })
              .click();
          }
          const title = page.getByRole("textbox", {
            exact: true,
            name: "Title",
          });
          await title.fill("Retained draft");
          if (entrypoint === "palette") {
            await page
              .getByRole("button", { exact: true, name: labels.palette })
              .click();
            await page
              .getByRole("option", { exact: true, name: labels.save })
              .click();
          } else {
            await page
              .getByRole("button", {
                exact: true,
                name: view === "action" ? "Revise" : labels.save,
              })
              .focus();
            await page.keyboard.press("Enter");
          }
          await expect(title).toBeDisabled();
          const saving = page
            .getByRole("status")
            .filter({ hasText: labels.saving });
          if (view !== "action") {
            await expect(saving).toBeVisible();
          }
          await page.evaluate(() => window.formErrorFocus.reject());
          await expect(saving).toHaveCount(0);
          await expect(
            page.getByText("Already used", { exact: true })
          ).toBeVisible();
          await expect(title).toBeEnabled();
          await expect(title).toBeFocused();
          await expect(title).toHaveValue("Retained draft");
          await expect(title).toHaveAttribute("aria-invalid", "true");
          const control = title.locator("..");
          const hasErrorBorderAndFocusRing = () =>
            control.evaluate((element) => {
              const styles = getComputedStyle(element);
              const probe = document.createElement("span");
              probe.style.color = styles.getPropertyValue(
                "--bezny-control-input-border-error"
              );
              element.append(probe);
              const errorColor = getComputedStyle(probe).color;
              probe.remove();
              return (
                styles.borderTopColor === errorColor &&
                styles.boxShadow !== "none"
              );
            });
          await expect.poll(hasErrorBorderAndFocusRing).toBe(true);
          const notes = page.getByRole("textbox", {
            exact: true,
            name: "Notes",
          });
          await notes.fill("Reviewed");
          await expect(notes).toBeFocused();
          // Retrying still submits the retained form through its existing owner.
          await page
            .getByRole("button", {
              exact: true,
              name: view === "action" ? "Revise" : labels.save,
            })
            .click();
          await expect(title).toBeDisabled();
          if (view !== "action") {
            await expect(saving).toBeVisible();
          }
          await page.evaluate(() => window.formErrorFocus.resolve());
          await expect(saving).toHaveCount(0);
          await expect(
            page.getByRole("textbox", { exact: true, name: "Title" })
          ).toHaveCount(0);
          await expect(
            page.getByRole("heading", { exact: true, name: "Document" })
          ).toBeVisible();
          assert.equal(
            await page.evaluate(() => window.formErrorFocus.writes()),
            2
          );
          assert.deepEqual(errors, []);
        });
      }
    }
  }
}
