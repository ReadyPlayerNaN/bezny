import { readFile } from "node:fs/promises";
import path from "node:path";

import { compile, compileString } from "sass";
import { describe, expect, it } from "vitest";

const referencePattern = /var\((?<token>--bezny-[\w-]+)/gu;
const declarationPattern = /(?<token>--bezny-[\w-]+)\s*:/gu;
const sassOptions = { loadPaths: [path.resolve("src")] };

describe("editorial demo tokens", () => {
  it("resolves all demo references through emitted base and control declarations", async () => {
    const { css } = compile(path.resolve("src/editorial-admin.module.scss"));
    const base = await readFile(
      path.resolve("../base/dist/style.css"),
      "utf-8"
    );
    const declarations = new Set(
      [...`${base}\n${css}`.matchAll(declarationPattern)].map(
        (match) => match.groups?.token
      )
    );
    const references = [...css.matchAll(referencePattern)].map(
      (match) => match.groups?.token
    );
    expect(references.length).toBeGreaterThan(0);
    expect(
      references.every((reference) => declarations.has(reference))
    ).toBeTruthy();
    expect(css).toContain(
      "--bezny-control-editorial-demo-padding: var(--bezny-structural-surface-padding)"
    );
  });

  it("resolves footer typography through all four token layers", () => {
    const { css } = compileString(
      '@use "../../base/src/tokens"; @use "editorial-admin.module";',
      sassOptions
    );
    const values = new Map(
      [...css.matchAll(/(?<token>--bezny-[\w-]+):\s*(?<value>[^;]+);/gu)].map(
        (match) => [match.groups?.token, match.groups?.value?.trim()]
      )
    );
    const resolve = (name: string): string | undefined => {
      const value = values.get(name);
      const reference = value?.match(/^var\((?<token>--bezny-[\w-]+)\)$/u);
      return reference?.groups?.token ? resolve(reference.groups.token) : value;
    };
    expect(resolve("--bezny-control-editorial-demo-font-size")).toBe(
      resolve("--bezny-structural-surface-font-size")
    );
    expect(resolve("--bezny-control-editorial-demo-line-height")).toMatch(
      /rem$/u
    );
  });

  it("does not retain package-owned header or palette styles in the demo", () => {
    const { css } = compile(path.resolve("src/editorial-admin.module.scss"));
    expect(css).not.toContain("palette-list-max-height");
    expect(css).not.toMatch(/\.palette/u);
    expect(css).not.toMatch(/\.headerTools/u);
  });

  it("leaves banner sizing to Shell and lets the status text wrap in flow", () => {
    const { css } = compile(path.resolve("src/editorial-admin.module.scss"));
    expect(css).not.toMatch(
      /\.application[^{}]*> header[^{}]*\{[^}]*\b(?:max-)?(?:height|padding)[\w-]*:/u
    );
    expect(css).not.toMatch(/\.application > main/u);
    expect(css).toMatch(
      /\.statusBar \{[^}]*overflow-wrap: anywhere;[^}]*font-size: var\(--bezny-control-editorial-demo-font-size\);/u
    );
    expect(css).not.toMatch(/\.(?:selectionBar|actionMenu|recordBody|form)\b/u);
  });

  it("keeps reference imports pure and rejects misspelled control keys", () => {
    expect(compileString('@use "editorial-appearance";', sassOptions).css).toBe(
      ""
    );
    expect(() =>
      compileString(
        '@use "editorial-appearance" as appearance; .test { gap: appearance.token("missing"); }',
        sassOptions
      )
    ).toThrow("Unknown control-editorial-demo token");
  });
});
