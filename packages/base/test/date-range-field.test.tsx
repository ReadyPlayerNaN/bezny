// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DateRangeField } from "../src/index.js";
import type { DateRange } from "../src/index.js";

const WindowForm = ({ save }: { save: (range: DateRange) => void }) => {
  const form = useForm({
    defaultValues: { window: { from: "2024-02-01", through: "2024-02-20" } },
  });
  return (
    <FormProvider {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => save(values.window))}
      >
        <DateRangeField
          name="window"
          label="Publication"
          help="Use local dates"
          locale="en-US"
          min="2024-01-01"
          today="2024-01-31"
          rules={{
            required: "Both dates required",
            validate: (range: DateRange) =>
              range.from !== range.through || "Choose multiple days",
          }}
        />
        <button type="submit">Save</button>
        <button type="button" onClick={() => form.reset()}>
          Reset
        </button>
      </form>
    </FormProvider>
  );
};

describe(DateRangeField, () => {
  afterEach(cleanup);

  it("associates the group, error and help with the range", async () => {
    const user = userEvent.setup();
    const save = vi.fn<(range: DateRange) => void>();
    render(<WindowForm save={save} />);
    expect(screen.getByRole("group", { name: "Publication" })).toBeTruthy();
    const end = screen.getByLabelText<HTMLInputElement>("Through");
    const submit = screen.getByText("Save");
    await user.clear(end);
    await user.type(end, "02/30/2024");
    await user.click(submit);
    const error = await screen.findByRole("alert");
    expect(error.textContent).toBe("Enter a valid date");
    expect(end.getAttribute("aria-describedby")).toContain(error.id);
    expect(end.getAttribute("aria-describedby")).toContain(
      screen.getByText("Use local dates").id
    );
    expect(end.getAttribute("aria-invalid")).toBe("true");
  });

  it("rejects invalid drafts instead of submitting stale values and focuses the invalid end", async () => {
    const user = userEvent.setup();
    const save = vi.fn<(range: DateRange) => void>();
    render(<WindowForm save={save} />);
    const end = screen.getByLabelText<HTMLInputElement>("Through");
    const submit = screen.getByText("Save");
    await user.clear(end);
    await user.type(end, "02/30/2024");
    await user.click(submit);
    await waitFor(() => expect(document.activeElement).toBe(end));
    expect(save).not.toHaveBeenCalled();
    await user.clear(end);
    await user.type(end, "02/29/2024");
    await user.click(submit);
    await waitFor(() =>
      expect(save).toHaveBeenCalledExactlyOnceWith({
        from: "2024-02-01",
        through: "2024-02-29",
      })
    );
    await user.click(screen.getByText("Reset"));
    expect(end.value).toBe("02/20/2024");
  });

  it("applies required and custom rules to both endpoints after presets", async () => {
    const user = userEvent.setup();
    const save = vi.fn<(range: DateRange) => void>();
    render(<WindowForm save={save} />);
    const submit = screen.getByText("Save");
    await user.click(screen.getByText("Clear range"));
    await user.click(submit);
    const required = await screen.findByRole("alert");
    expect(required.textContent).toBe("Both dates required");
    await user.click(screen.getByText("Today"));
    await user.click(submit);
    const single = await screen.findByRole("alert");
    expect(single.textContent).toBe("Choose multiple days");
    await user.click(screen.getByText("Next month"));
    await user.click(submit);
    await waitFor(() =>
      expect(save).toHaveBeenCalledExactlyOnceWith({
        from: "2024-02-01",
        through: "2024-02-29",
      })
    );
  });
});
