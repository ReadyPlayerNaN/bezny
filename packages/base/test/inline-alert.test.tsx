// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, it, expect } from "vitest";

import { InlineAlert, Button } from "../src/index.js";

describe(InlineAlert, () => {
  afterEach(cleanup);

  it("keeps recovery controls outside announcements", () => {
    const { rerender } = render(
      <InlineAlert
        tone="critical"
        label="Chyba"
        actions={<Button>Retry</Button>}
      >
        Offline
      </InlineAlert>
    );
    expect(screen.getByRole("alert").textContent).toBe("ChybaOffline");
    expect(screen.getByRole("button").closest("[role=alert]")).toBeNull();
    rerender(<InlineAlert tone="success">Connected</InlineAlert>);
    expect(screen.getByRole("status").textContent).toContain("Connected");
  });
});
