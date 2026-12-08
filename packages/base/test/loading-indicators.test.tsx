// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  BackgroundReloadIndicator,
  ExplicitLoadIndicator,
  StalenessCheckIndicator,
} from "../src/index.js";

describe(BackgroundReloadIndicator, () => {
  afterEach(cleanup);

  it("announces one polite status and keeps the strip decorative", () => {
    const { container } = render(
      <BackgroundReloadIndicator label="Refreshing records…" />
    );
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Refreshing records…");
    expect(status.className).not.toBe("");
    expect(container.querySelector("[aria-hidden=true]")).toBeTruthy();
    expect(container.querySelector("button, a, [tabindex]")).toBeNull();
  });

  it("shows the same status visibly without a second announcement", () => {
    render(<BackgroundReloadIndicator label="Refreshing records…" showLabel />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByText("Refreshing records…").className).toMatch(
      /visible/iu
    );
  });
});

describe(StalenessCheckIndicator, () => {
  afterEach(cleanup);

  it("stays decorative without children, focusability, or announcements", () => {
    const { container } = render(<StalenessCheckIndicator id="probe" />);
    const dot = container.querySelector("span");
    expect(dot?.getAttribute("aria-hidden")).toBe("true");
    expect(dot?.hasAttribute("tabindex")).toBeFalsy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe(ExplicitLoadIndicator, () => {
  afterEach(cleanup);

  it("veils the region, announces the status once, and labels it visibly", () => {
    const { container } = render(
      <ExplicitLoadIndicator label="Loading page 2…" />
    );
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Loading page 2…");
    const veil = container.querySelector("[aria-hidden=true]");
    expect(veil).toBeTruthy();
    expect(veil?.querySelector("[class*=spinner]")).toBeTruthy();
    expect(veil?.textContent).toContain("Loading page 2…");
  });

  it("can hide the visible label while still announcing the status", () => {
    const { container } = render(
      <ExplicitLoadIndicator label="Refreshing records…" showLabel={false} />
    );
    expect(screen.getByRole("status").textContent).toBe("Refreshing records…");
    const veil = container.querySelector("[aria-hidden=true]");
    expect(veil?.querySelector("[class*=spinner]")).toBeTruthy();
    expect(veil?.textContent).not.toContain("Refreshing records…");
  });
});
