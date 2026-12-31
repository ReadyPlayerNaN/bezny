// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DateTimeInput,
  DurationInput,
  TimeInput,
  TimezoneInput,
} from "../src/index.js";

describe("temporal inputs", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows invalid and disabled states on the timezone frame", async () => {
    const user = userEvent.setup();
    const view = render(
      <TimezoneInput aria-label="Zone" timezones={["UTC"]} />
    );
    const zone = screen.getByRole<HTMLSelectElement>("combobox");
    expect(zone.tagName).toBe("BUTTON");
    view.rerender(
      <TimezoneInput
        aria-label="Zone"
        aria-invalid
        disabled
        timezones={["UTC"]}
      />
    );
    expect(zone.getAttribute("aria-invalid")).toBe("true");
    expect(zone.disabled).toBeTruthy();
    await user.click(zone);
    expect(zone.getAttribute("aria-expanded")).toBe("false");
  });

  it("submits local values and the selected IANA identifier unchanged", async () => {
    vi.stubGlobal("matchMedia", () => ({
      addEventListener: vi.fn<() => void>(),
      matches: true,
      removeEventListener: vi.fn<() => void>(),
    }));
    const user = userEvent.setup();
    render(
      <form aria-label="Schedule">
        <TimeInput name="time" aria-label="Time" defaultValue="09:30" />
        <DateTimeInput
          name="start"
          aria-label="Start"
          defaultValue="2026-08-15T09:30"
        />
        <TimezoneInput
          name="zone"
          aria-label="Zone"
          timezones={["UTC", "Europe/Prague"]}
        />
      </form>
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Zone" }),
      "Europe/Prague"
    );
    expect(
      Object.fromEntries(
        new FormData(screen.getByRole<HTMLFormElement>("form"))
      )
    ).toStrictEqual({
      start: "2026-08-15T09:30",
      time: "09:30",
      zone: "Europe/Prague",
    });
  });

  it.each([
    ["P1M", true],
    ["PT1M", true],
    ["P2W", true],
    ["PT0.5S", true],
    ["P", false],
    ["P1DT", false],
    ["P1W2D", false],
    ["PT1.5H30M", false],
  ])("validates %s", (value, valid) => {
    render(
      <DurationInput aria-label="Duration" defaultValue={String(value)} />
    );
    expect(screen.getByRole<HTMLInputElement>("textbox").checkValidity()).toBe(
      valid
    );
  });
});
