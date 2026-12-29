// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { HeadingLevelProvider, Markdown } from "../src/index.js";

describe(Markdown, () => {
  afterEach(cleanup);

  it("renders semantic headings, lists, links and code at the root", () => {
    const { container } = render(
      <Markdown
        content={
          "# Guide\n\n- [Policy](/policy)\n\n`inline`\n\n```js\nconst ready = true;\n```"
        }
      />
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Guide" })
    ).toBeTruthy();
    expect(screen.getByRole("listitem").textContent).toBe("Policy");
    expect(
      screen.getByRole("link", { name: "Policy" }).getAttribute("href")
    ).toBe("/policy");
    expect(screen.getByText("inline").tagName).toBe("CODE");
    expect(container.querySelector("pre > code.language-js")?.textContent).toBe(
      "const ready = true;\n"
    );
  });

  it("offsets the source heading hierarchy to the current context and caps it at h6", () => {
    render(
      <HeadingLevelProvider level={3}>
        <Markdown content={"# Section\n\n## Subsection\n\n###### Deep"} />
      </HeadingLevelProvider>
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "Section" })
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 4, name: "Subsection" })
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 6, name: "Deep" })
    ).toBeTruthy();
  });

  it("does not render raw HTML or retain unsafe Markdown link destinations", () => {
    const { container } = render(
      <Markdown
        content={
          '<img src="x" onerror="alert(1)">\n\n[Unsafe](javascript:alert%281%29)'
        }
      />
    );
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("Unsafe").getAttribute("href")).toBe("");
  });
});
