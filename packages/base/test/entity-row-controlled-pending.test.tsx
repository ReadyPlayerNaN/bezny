// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EntityRowList } from "../src/content/entity-row.js";

describe("host selection while a combined action is pending", () => {
  afterEach(cleanup);

  it("does not request clearing an unrelated replacement selection", async () => {
    const gate = Promise.withResolvers<boolean>();
    const run = vi.fn<() => Promise<void>>(async () => {
      await gate.promise;
    });
    const change = vi.fn<(ids: string[]) => void>();
    const rows = ["a", "b", "c"].map((id) => ({
      actions: [
        { key: "archive", label: "Archive", onBulkSelect: run, onSelect: run },
      ],
      id,
      title: id,
    }));
    const view = (ids: string[]) => (
      <EntityRowList
        rows={rows}
        selectedIds={ids}
        onSelectedIdsChange={change}
      />
    );
    const { rerender } = render(view(["a", "b"]));
    const user = userEvent.setup();
    fireEvent.contextMenu(screen.getByRole("group", { name: "Item a" }));
    await user.click(await screen.findByRole("menuitem", { name: "Archive" }));
    expect(run).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
    rerender(view(["c"]));
    await act(async () => {
      gate.resolve(true);
      await gate.promise;
    });
    expect(
      screen
        .getByRole("checkbox", { name: "Deselect c" })
        .getAttribute("aria-checked")
    ).toBe("true");
    expect(change.mock.calls).not.toContainEqual([[]]);
  });
});
