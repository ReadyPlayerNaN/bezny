// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CopyButton } from "../src/index.js";

describe(CopyButton, () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("reports only the current value and permits retry after denial", async () => {
    const writeText = vi
      .fn<(text: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error("denied"))
      .mockImplementation(async () => {});
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const { rerender } = render(
      <CopyButton text="first" failedLabel="Select manually" />
    );
    const button = screen.getByRole("button");
    fireEvent.click(button);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Select manually");
    fireEvent.click(button);
    await expect(screen.findByText("Copied")).resolves.toBeTruthy();
    expect(writeText).toHaveBeenLastCalledWith("first");
    rerender(<CopyButton text="" />);
    expect(screen.queryByText("Copied")).toBeNull();
    expect(screen.getByRole("button").hasAttribute("disabled")).toBeTruthy();
  });
});
