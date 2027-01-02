// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, it, expect } from "vitest";

import { EmptyState, Button } from "../src/index.js";

describe(EmptyState, () => {
  afterEach(cleanup);

  it("names each collection separately and exposes only supplied actions", () => {
    render(
      <>
        <EmptyState title="No drafts" actions={<Button>Create</Button>}>
          Get started
        </EmptyState>
        <EmptyState title="No reviews" />
      </>
    );
    expect(
      within(screen.getByRole("region", { name: "No drafts" })).getByRole(
        "button"
      ).textContent
    ).toBe("Create");
    expect(
      within(screen.getByRole("region", { name: "No reviews" })).queryByRole(
        "button"
      )
    ).toBeNull();
  });
});
