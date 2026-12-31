// @vitest-environment jsdom
import { execFileSync } from "node:child_process";
import path from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EntityRowList } from "../src/content/entity-row.js";

const rows = [
  { id: "a", title: "A" },
  { id: "b", title: "B" },
];
const ids = rows.map(({ id }) => id);
const CancelConfirmation = "Cancel confirmation";
const BulkHost = ({
  attempt,
  change,
}: {
  attempt: () => Promise<void>;
  change: (ids: string[]) => void;
}) => {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <EntityRowList
        rows={rows}
        selectable
        selectedIds={ids}
        onSelectedIdsChange={change}
        selectionActions={[
          {
            key: "archive",
            label: "Archive both",
            onSelect: async () => {
              await attempt();
              setConfirming(true);
            },
          },
        ]}
      />
      {confirming && (
        <button type="button" onClick={() => setConfirming(false)}>
          {CancelConfirmation}
        </button>
      )}
    </>
  );
};
describe("Controlled bulk selection", () => {
  afterEach(cleanup);

  it("replays a rejected bulk command, retry and cancellation against the selection model", async () => {
    const attempt = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("Try again"))
      .mockResolvedValue();
    const change = vi.fn<(ids: string[]) => void>();
    const user = userEvent.setup();
    render(<BulkHost attempt={attempt} change={change} />);
    const row = screen.getByRole("group", { name: "Item a" });
    const first = screen.getByRole("checkbox", { name: "Deselect A" });
    const second = screen.getByRole("checkbox", { name: "Deselect B" });
    const snapshot = () => ({
      confirmation:
        screen.queryByRole("button", { name: CancelConfirmation }) !== null,
      error: screen.queryByRole("alert") !== null,
      first: first.getAttribute("aria-checked") === "true",
      menu: screen.queryByRole("menu") !== null,
      requested_clear: change.mock.calls.some(
        ([selection]) => selection.length === 0
      ),
      second: second.getAttribute("aria-checked") === "true",
    });
    const trace = [JSON.stringify({ state: snapshot() })];
    const record = (action: string) =>
      trace.push(JSON.stringify({ action, args: [], state: snapshot() }));
    fireEvent.contextMenu(row);
    record("open");
    await user.keyboard("{Escape}");
    record("cancel");
    fireEvent.contextMenu(row);
    record("open");
    await user.click(screen.getByRole("menuitem", { name: "Archive both" }));
    await screen.findByRole("alert");
    record("reject");
    await user.click(screen.getByRole("menuitem", { name: "Archive both" }));
    await screen.findByRole("button", { name: CancelConfirmation });
    record("request_confirmation");
    await user.click(screen.getByRole("button", { name: CancelConfirmation }));
    record("decline");
    expect(attempt).toHaveBeenCalledTimes(2);
    expect(change).not.toHaveBeenCalled();
    const root = path.resolve(import.meta.dirname, "../../..");
    execFileSync(
      "pnpm",
      [
        "exec",
        "spock",
        "trace",
        "spec/entity-row-bulk.spock",
        "-",
        "--model",
        "controlled_pair",
        "--require-all-fields-every-state",
        "--require-all-actions",
        "--max-hidden",
        "0",
      ],
      { cwd: root, input: trace.join("\n") }
    );
  });
});
