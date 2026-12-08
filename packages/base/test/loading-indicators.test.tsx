// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BackgroundActivityIndicator } from "../src/index.js";

describe(BackgroundActivityIndicator, () => {
  afterEach(cleanup);

  it("mounts settled without activity signals", () => {
    const { container } = render(<BackgroundActivityIndicator state={null} />);
    const indicator = container.firstElementChild as HTMLElement;
    expect(Object.hasOwn(indicator.dataset, "active")).toBeFalsy();
    expect(Object.hasOwn(indicator.dataset, "state")).toBeFalsy();
  });

  it("enters with a decorative checking state", () => {
    const { container } = render(
      <BackgroundActivityIndicator state="checking" />
    );
    const indicator = container.firstElementChild as HTMLElement;
    expect(indicator.dataset.active).toBe("true");
    expect(indicator.dataset.state).toBe("checking");
    expect(indicator.querySelector("[aria-hidden=true]")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
    expect(indicator.querySelector("button, a, [tabindex]")).toBeNull();
  });

  it("announces the localized reload status only while reloading", () => {
    const { container, rerender } = render(
      <BackgroundActivityIndicator
        state="checking"
        label="Refreshing records…"
      />
    );
    expect(screen.queryByRole("status")).toBeNull();

    rerender(
      <BackgroundActivityIndicator
        state="reloading"
        label="Refreshing records…"
      />
    );
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-label")).toBe("Refreshing records…");
    const indicator = container.firstElementChild as HTMLElement;
    expect(indicator.dataset.state).toBe("reloading");

    rerender(<BackgroundActivityIndicator state={null} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("keeps one element across state flips for CSS transitions", () => {
    const { container, rerender } = render(
      <BackgroundActivityIndicator state="checking" />
    );
    const indicator = container.firstElementChild;
    rerender(<BackgroundActivityIndicator state="reloading" />);
    rerender(<BackgroundActivityIndicator state={null} />);
    rerender(<BackgroundActivityIndicator state="reloading" />);
    expect(container.firstElementChild).toBe(indicator);
  });
});
