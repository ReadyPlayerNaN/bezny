/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals -- Verify the published build and compiled token contracts. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  BackgroundReloadIndicator,
  ExplicitLoadIndicator,
  StalenessCheckIndicator,
} from "@bezny/base";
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

test("published loading indicators render their retained-content signals", () => {
  const reload = renderToStaticMarkup(
    createElement(BackgroundReloadIndicator, { label: "Refreshing records…" })
  );
  assert.ok(reload.includes("<output"));
  assert.ok(reload.includes("Refreshing records…"));
  assert.ok(reload.includes("aria-hidden"));

  const check = renderToStaticMarkup(createElement(StalenessCheckIndicator));
  assert.ok(check.includes('aria-hidden="true"'));

  const explicit = renderToStaticMarkup(
    createElement(ExplicitLoadIndicator, { label: "Loading page 2…" })
  );
  assert.ok(explicit.includes("<output"));
  assert.ok(explicit.includes("Loading page 2…"));
});

test("loading indicator motion respects reduced motion and adjacent token layers", () => {
  assert.match(css, /prefers-reduced-motion:reduce[^}]*animation:none/u);
  for (const control of [
    "background-reload",
    "staleness-check",
    "explicit-load",
  ]) {
    assert.match(
      css,
      new RegExp(
        `--bezny-control-${control}-[\\w-]+:var\\(--bezny-structural-`,
        "u"
      )
    );
  }
  assert.match(
    css,
    /--bezny-structural-loading-strip-color:var\(--bezny-logical-color-brand\)/u
  );
  assert.match(
    css,
    /--bezny-logical-loading-veil-background:var\(--bezny-foundation-color-white\)|--bezny-logical-loading-veil-background:color-mix/u
  );
});

test("loading appearance imports are pure, emit locally, and reject unknown keys", () => {
  for (const appearance of [
    "loading/background-reload-indicator-appearance",
    "loading/staleness-check-indicator-appearance",
    "loading/explicit-load-indicator-appearance",
  ]) {
    assert.equal(compile(`@use "${appearance}";`), "");
    assert.throws(
      () =>
        compile(
          `@use "${appearance}" as appearance; .probe { color: appearance.token("missing"); }`
        ),
      /Unknown/u
    );
  }
  assert.match(
    compile(
      '@use "loading/background-reload-indicator-appearance" as appearance; .probe { @include appearance.declarations; }'
    ),
    /--bezny-control-background-reload-strip-color:/u
  );
});
