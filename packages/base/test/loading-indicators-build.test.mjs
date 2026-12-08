/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals -- Verify the published build and compiled token contracts. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { BackgroundActivityIndicator } from "@bezny/base";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compileString } from "sass";

const css = readFileSync(
  new URL(import.meta.resolve("@bezny/base/style.css")),
  "utf-8"
);
const sourceDirectory = fileURLToPath(new URL("../src", import.meta.url));
const compile = (source) =>
  compileString(source, { loadPaths: [sourceDirectory] }).css;

test("published background activity indicator renders both states", () => {
  const settled = renderToStaticMarkup(
    createElement(BackgroundActivityIndicator, { state: null })
  );
  assert.ok(settled.includes("data-active") === false);
  assert.ok(settled.includes("aria-hidden"));

  const checking = renderToStaticMarkup(
    createElement(BackgroundActivityIndicator, { state: "checking" })
  );
  assert.ok(checking.includes('data-state="checking"'));

  const reloading = renderToStaticMarkup(
    createElement(BackgroundActivityIndicator, {
      label: "Refreshing records…",
      state: "reloading",
    })
  );
  assert.ok(reloading.includes('data-state="reloading"'));
  assert.ok(reloading.includes("Refreshing records…"));
});

test("background activity motion respects reduced motion and adjacent token layers", () => {
  assert.match(css, /prefers-reduced-motion:reduce[^}]*animation:none/u);
  assert.match(
    css,
    /--bezny-control-background-activity-dot-size:var\(--bezny-structural-loading-check-dot-size\)/u
  );
  assert.match(
    css,
    /--bezny-control-background-activity-reload-dot-size:var\(--bezny-structural-loading-reload-dot-size\)/u
  );
  assert.match(
    css,
    /--bezny-structural-loading-reload-dot-size:var\(--bezny-logical-reload-dot-size\)/u
  );
  assert.match(
    css,
    /--bezny-control-background-activity-dot-color:var\(--bezny-structural-loading-check-dot-color\)/u
  );
  assert.match(
    css,
    /\[data-state=reloading\] \._dot[^{]*\{inline-size:var\(--bezny-control-background-activity-reload-dot-size\)/u
  );
});

test("background activity appearance imports are pure, emit locally, and reject unknown keys", () => {
  const appearance = "loading/background-activity-indicator-appearance";
  assert.equal(compile(`@use "${appearance}";`), "");
  assert.match(
    compile(
      `@use "${appearance}" as appearance; .probe { @include appearance.declarations; }`
    ),
    /--bezny-control-background-activity-dot-color:/u
  );
  assert.throws(
    () =>
      compile(
        `@use "${appearance}" as appearance; .probe { color: appearance.token("missing"); }`
      ),
    /Unknown/u
  );
});
