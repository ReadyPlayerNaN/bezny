// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ColorInput,
  NumberInput,
  RangeInput,
  WeekInput,
} from "../src/index.js";

describe("native value inputs", () => {
  afterEach(cleanup);

  it.each([
    [WeekInput, "week", "2026-W34", "2026-W35"],
    [NumberInput, "number", "12", "14"],
    [RangeInput, "range", "40", "50"],
    [ColorInput, "color", "#336699", "#ffffff"],
  ] as const)(
    "forwards native %o input state and focus",
    async (Control, type, initial, next) => {
      const user = userEvent.setup();
      const ref = createRef<HTMLInputElement>();
      const props = { "aria-label": "Setting", name: "setting", ref };
      const view = render(<Control {...props} defaultValue={initial} />);
      await user.tab();
      expect(ref.current).toBe(screen.getByLabelText("Setting"));
      expect(document.activeElement).toBe(ref.current);
      expect(ref.current?.type).toBe(type);
      expect(ref.current?.value).toBe(initial);
      view.unmount();
      const onChange = vi.fn<() => void>();
      const controlled = render(
        <Control {...props} value={initial} onChange={onChange} />
      );
      controlled.rerender(
        <Control {...props} value={next} onChange={onChange} />
      );
      expect(ref.current?.value).toBe(next);
    }
  );
});
