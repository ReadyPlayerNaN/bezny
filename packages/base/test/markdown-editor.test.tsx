// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect, vi } from "vitest";

import { MarkdownEditor } from "../src/index.js";

describe(MarkdownEditor, () => {
  afterEach(cleanup);

  it("retains the selection for toggling markup and previews without hiding the form value", async () => {
    const user = userEvent.setup();
    render(<MarkdownEditor aria-label="Body" defaultValue="a note" />);
    const area = screen.getByRole<HTMLTextAreaElement>("textbox");
    area.setSelectionRange(2, 6);
    const button = screen.getByRole("button", { name: "Bold" });
    await user.click(button);
    expect(area.value).toBe("a **note**");
    expect(document.activeElement).toBe(area);
    await user.click(screen.getByRole("switch"));
    expect(screen.getByText("note").tagName).toBe("STRONG");
    await user.click(button);
    expect(area.value).toBe("a note");
  });

  it("emits edits but respects the supplied value and read-only state", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    const { rerender } = render(
      <MarkdownEditor value="" onValueChange={change} />
    );
    await user.click(screen.getByRole("button", { name: "Code" }));

    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe("");
    rerender(
      <MarkdownEditor value="Example" readOnly onValueChange={change} />
    );
    await user.click(screen.getByRole("button", { name: "Italic" }));
    expect(change).toHaveBeenCalledExactlyOnceWith("``");
  });
});
