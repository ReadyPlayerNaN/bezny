/* oxlint-disable vitest/no-import-node-test, vitest/prefer-importing-vitest-globals -- Validate shipped CSS and actual external dependency declarations. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { parseSync } from "vite";

const entry = new URL(import.meta.resolve("@bezny/base"));
const javascript = readFileSync(entry, "utf-8");
const css = readFileSync(
  new URL(import.meta.resolve("@bezny/base/style.css")),
  "utf-8"
);
const manifest = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf-8")
);

test("published scroll locking and Select viewport rules are in the external stylesheet", () => {
  assert.match(css, /overflow:hidden!important/u);
  assert.match(css, /overscroll-behavior:contain/u);
  assert.match(css, /scrollbar-gutter:stable/u);
  assert.match(css, /scrollbar-width:none/u);
  assert.match(css, /-ms-overflow-style:none/u);
  assert.match(css, /-webkit-overflow-scrolling:touch/u);
  assert.match(css, /::-webkit-scrollbar\{display:none\}/u);
  assert.ok(javascript.includes("data-bezny-scroll-locked"));
});

const importedModules = (source) => {
  const { module, errors } = parseSync("index.js", source);
  assert.deepEqual(errors, []);
  return [
    ...module.staticImports.map(({ moduleRequest }) => moduleRequest.value),
    ...module.staticExports.flatMap(({ entries }) =>
      entries.flatMap(({ moduleRequest }) =>
        moduleRequest ? [moduleRequest.value] : []
      )
    ),
    ...module.dynamicImports.map(({ moduleRequest }) => {
      const specifier = source.slice(moduleRequest.start, moduleRequest.end);
      const parsed = parseSync("specifier.js", `import ${specifier}`);
      assert.deepEqual(parsed.errors, [], "Expected a literal dynamic import");
      return parsed.module.staticImports[0].moduleRequest.value;
    }),
  ];
};

test("distinguishes range properties from imports and re-exports", () => {
  assert.deepEqual(
    importedModules(
      `import 'one'; import { value } from 'two'; export * from 'three'; if ('from' in value && typeof value.from === 'string') import('four');`
    ),
    ["one", "two", "three", "four"]
  );
});

test("every emitted external package import is declared, including shared Radix contexts", () => {
  const imports = importedModules(javascript);
  assert.ok(imports.length > 0);
  for (const id of imports) {
    if (!id.startsWith(".")) {
      const name = id.startsWith("@")
        ? id.split("/").slice(0, 2).join("/")
        : id.split("/")[0];
      assert.ok(
        manifest.dependencies[name] || manifest.peerDependencies[name],
        `Undeclared emitted dependency ${name}`
      );
    }
  }
});
