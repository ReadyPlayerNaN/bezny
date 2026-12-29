// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "../src/index.js";

describe(Drawer, () => {
  afterEach(cleanup);

  it("opens from the keyboard, traps focus and returns it after Escape", async () => {
    const user = userEvent.setup();
    render(
      <Drawer>
        <DrawerTrigger>Open filters</DrawerTrigger>
        <DrawerContent side="bottom">
          <DrawerTitle>Filters</DrawerTitle>
          <DrawerDescription>Refine your results.</DrawerDescription>
          <button type="button">Apply</button>
          <DrawerClose>Close</DrawerClose>
        </DrawerContent>
      </Drawer>
    );
    const trigger = screen.getByRole("button", { name: "Open filters" });
    await user.tab();
    await user.keyboard("{Enter}");
    const drawer = screen.getByRole("dialog", {
      description: "Refine your results.",
      name: "Filters",
    });
    expect(drawer.dataset.side).toBe("bottom");
    const apply = screen.getByRole("button", { name: "Apply" });
    expect(document.activeElement).toBe(apply);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Close" })
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("requests dismissal without changing controlled state and defaults to the right edge", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(
      <Drawer open onOpenChange={onOpenChange}>
        <DrawerContent aria-describedby={undefined}>
          <DrawerTitle>Inspector</DrawerTitle>
          <DrawerClose>Close</DrawerClose>
        </DrawerContent>
      </Drawer>
    );
    expect(screen.getByRole("dialog", { name: "Inspector" }).dataset.side).toBe(
      "right"
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.getByRole("dialog", { name: "Inspector" })).toBeTruthy();
  });
});
