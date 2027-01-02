// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, it, expect, vi } from "vitest";

import { CalendarView } from "../src/index.js";
import type { CalendarPeriod } from "../src/index.js";

describe(CalendarView, () => {
  afterEach(cleanup);

  it("includes overlapping events and excludes the next month", () => {
    render(
      <CalendarView
        period="month"
        date="2024-02-01"
        events={[
          {
            content: "Trip",
            date: "2024-01-30",
            id: "one",
            through: "2024-02-02",
          },
          { content: "Delivery", date: "2024-03-01", id: "two" },
        ]}
        onNavigate={vi.fn<(date: string, period: CalendarPeriod) => void>()}
      />
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(29);
    expect(screen.getAllByText("Trip")).toHaveLength(2);
    expect(screen.queryByText("Delivery")).toBeNull();
  });

  it("clamps the day at month boundaries and accepts a controlled change of period", async () => {
    const user = userEvent.setup();
    const navigate = vi.fn<(date: string, period: CalendarPeriod) => void>();
    render(
      <CalendarView
        period="month"
        date="2024-01-31"
        events={[]}
        onNavigate={navigate}
      />
    );
    await user.click(screen.getByText("Next"));
    expect(navigate).toHaveBeenLastCalledWith("2024-02-29", "month");
    await user.click(screen.getByText("Day"));
    expect(navigate).toHaveBeenLastCalledWith("2024-01-31", "day");
  });
});
