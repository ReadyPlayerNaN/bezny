// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MarkdownField } from "../src/index.js";

const NotesForm = ({ save }: { save: (body: string) => void }) => {
  const { control, handleSubmit } = useForm({ defaultValues: { body: "" } });
  return (
    <form noValidate onSubmit={handleSubmit(({ body }) => save(body))}>
      <MarkdownField
        name="body"
        control={control}
        label="Notes"
        help="Use Markdown"
        rules={{ required: "Add notes" }}
      />
      <button type="submit">Save</button>
    </form>
  );
};

describe(MarkdownField, () => {
  afterEach(cleanup);

  it("connects label, help and errors to the editable source and focuses it", async () => {
    const user = userEvent.setup();
    const save = vi.fn<(body: string) => void>();
    render(<NotesForm save={save} />);
    const area = screen.getByRole("textbox", { name: "Notes" });
    await user.click(screen.getByText("Save"));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Add notes");
    expect(area.getAttribute("aria-describedby")).toBe(
      `${alert.id} ${screen.getByText("Use Markdown").id}`
    );
    expect(area.getAttribute("aria-invalid")).toBe("true");
    await waitFor(() => expect(document.activeElement).toBe(area));
    expect(save).not.toHaveBeenCalled();
  });

  it("submits the formatted source even with preview open", async () => {
    const user = userEvent.setup();
    const save = vi.fn<(body: string) => void>();
    render(<NotesForm save={save} />);
    await user.type(screen.getByRole("textbox", { name: "Notes" }), "Hello");
    await user.keyboard("{Control>}a{/Control}");
    await user.click(screen.getByText("Bold"));
    await user.click(screen.getByRole("switch", { name: "Preview" }));
    await user.click(screen.getByText("Save"));
    await waitFor(() =>
      expect(save).toHaveBeenCalledExactlyOnceWith("**Hello**")
    );
  });
});
