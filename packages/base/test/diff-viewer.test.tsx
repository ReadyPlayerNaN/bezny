// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect } from "vitest";

import { DiffViewer } from "../src/index.js";

describe(DiffViewer, () => {
  afterEach(cleanup);

  it("distinguishes empty from absent and marks only changed text", () => {
    const { rerender } = render(
      <DiffViewer
        fields={[
          { after: "A 🌴 tree", before: "A 🌲 tree", id: "a", label: "Title" },
          { after: "", before: null, id: "b", label: "Notes" },
          { after: "x", before: "x", id: "c", label: "Same" },
        ]}
      />
    );
    expect(screen.queryByText("Same")).toBeNull();
    expect(screen.getByText("Empty")).toBeTruthy();
    expect(screen.getByText("Not set")).toBeTruthy();
    expect(screen.getByText("🌴").tagName).toBe("MARK");
    rerender(<DiffViewer fields={[]} />);
    expect(screen.getByText("No changes")).toBeTruthy();
  });
});
