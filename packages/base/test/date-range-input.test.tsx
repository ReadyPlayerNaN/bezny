// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect, vi } from "vitest";

import { DateRangeInput, calendarPeriod } from "../src/index.js";
import type { DateRange } from "../src/index.js";

describe(DateRangeInput, () => {
  afterEach(cleanup);

  it("selects an entire leap month and accounts for local week boundaries", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: DateRange) => void>();
    render(
      <DateRangeInput
        today="2024-01-31"
        value={{ from: "", through: "" }}
        onValueChange={change}
      />
    );
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(change).toHaveBeenCalledExactlyOnceWith({
      from: "2024-02-01",
      through: "2024-02-29",
    });
    expect(calendarPeriod("2023-12-31", "week", 0)).toStrictEqual({
      from: "2023-12-31",
      through: "2024-01-06",
    });
  });

  it("blocks unavailable presets and clears the old end when moving past it", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: DateRange) => void>();
    render(
      <DateRangeInput
        locale="en-US"
        max="2024-01-31"
        today="2024-01-01"
        value={{ from: "", through: "2024-01-01" }}
        onValueChange={change}
      />
    );
    await user.click(screen.getByRole("button", { name: "Next month" }));
    await user.type(screen.getByLabelText("From"), "01/15/2024{Enter}");
    expect(change).toHaveBeenCalledExactlyOnceWith({
      from: "2024-01-15",
      through: "",
    });
  });
});
