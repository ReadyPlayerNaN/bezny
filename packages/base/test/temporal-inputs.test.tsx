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
    ["h:mm", "PT1H23M"],
    ["m:ss", "PT1M23S"],
  ] as const)("interprets %s", async (clockFormat, iso) => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    render(<DurationInput clockFormat={clockFormat} onValueChange={change} />);
    await user.type(screen.getByRole("textbox"), "1:23");
    expect(change).toHaveBeenLastCalledWith(iso);
  });

  it("accepts typed and pasted ISO durations and expands them on blur", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    render(<DurationInput aria-label="Duration" onValueChange={change} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    await user.type(input, "PT1H30M");
    expect(change).toHaveBeenLastCalledWith("PT1H30M");
    await user.tab();
    expect(input.value).toBe("1 hour 30 minutes");
    await user.clear(input);
    await user.paste("P1MT2.5S");
    expect(change).toHaveBeenLastCalledWith("P1MT2.5S");
    await user.tab();
    expect(input.value).toBe("1 month 2.5 seconds");
  });

  it.each(["P", "PT", "P1DT", "P1W2D", "PT2S"])(
    "rejects malformed or out-of-range ISO %s",
    async (text) => {
      const user = userEvent.setup();
      render(<DurationInput minUnit="minute" />);
      const input = screen.getByRole<HTMLInputElement>("textbox");
      await user.click(input);
      await user.paste(text);
      expect(input.checkValidity()).toBeFalsy();
    }
  );

  it.each([
    ["999999999999999999999999:23", "PT999999999999999999999999H23M"],
    ["9007199254740993:00:05", "PT9007199254740993H0M5S"],
    ["000:00", "PT0H0M"],
  ])("preserves exact clock digits for %s", async (clock, expected) => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    render(<DurationInput onValueChange={change} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    await user.click(input);
    await user.paste(clock);
    await user.tab();
    expect(change).toHaveBeenLastCalledWith(expected);
    expect(input.checkValidity()).toBeTruthy();
  });

  it("limits English units", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    render(
      <DurationInput minUnit="minute" maxUnit="hour" onValueChange={change} />
    );
    const input = screen.getByRole<HTMLInputElement>("textbox");
    await user.type(input, "2 hours 5 minutes");
    expect(change).toHaveBeenLastCalledWith("PT2H5M");
    const reject = async (text: string) => {
      await user.clear(input);
      await user.type(input, text);
      expect(input.checkValidity()).toBeFalsy();
    };
    await reject("2 seconds");
    await reject("2 days");
    await reject("1:65");
  });

  it("submits one ISO value from English text", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    render(
      <form aria-label="Job">
        <DurationInput
          name="duration"
          aria-label="Duration"
          defaultValue="P1MT30M"
          onValueChange={change}
        />
      </form>
    );
    const field = screen.getByRole("textbox");
    await user.clear(field);
    await user.type(field, "1 month 1h 30m");
    expect(change).toHaveBeenLastCalledWith("P1MT1H30M");
    expect(
      new FormData(screen.getByRole<HTMLFormElement>("form")).get("duration")
    ).toBe("P1MT1H30M");
  });

  it("keeps controlled values and distinguishes empty from zero", async () => {
    const user = userEvent.setup();
    const change = vi.fn<(value: string) => void>();
    render(<DurationInput value="PT0S" onValueChange={change} />);
    const seconds = screen.getByRole<HTMLInputElement>("textbox");
    await user.clear(seconds);
    expect(change).toHaveBeenCalledWith("");
    await user.tab();
    expect(seconds.value).toBe("0 seconds");
  });
});
