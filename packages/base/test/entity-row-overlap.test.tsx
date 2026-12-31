// @vitest-environment jsdom
import { execFileSync } from "node:child_process";
import path from "node:path";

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

// Track invocation lifetime in the actual callback, independently of the model.
const deferredAction = () => {
  const gate = Promise.withResolvers<boolean>();
  let pending = false;
  const run = vi.fn<() => Promise<void>>(async () => {
    pending = true;
    try {
      await gate.promise;
    } finally {
      pending = false;
    }
  });
  return { gate, pending: () => pending, run };
};

const checkbox = (id: string) =>
  screen.getByRole("checkbox", { name: `Select ${id}` });
const checked = (element: HTMLElement) =>
  element.getAttribute("aria-checked") === "true";

describe("Uncontrolled overlapping row commands", () => {
  afterEach(cleanup);

  it.each(["finish_pair", "reject_pair"] as const)(
    "preserves targets across %s",
    async (outcome) => {
      const pair = deferredAction();
      const third = deferredAction();
      const user = userEvent.setup();
      const rows = ["a", "b", "c"].map((id) => ({
        actions: [
          {
            key: "archive",
            label: "Archive",
            onBulkSelect: pair.run,
            onSelect: third.run,
          },
        ],
        id,
        title: id,
      }));
      render(<EntityRowList rows={rows} />);
      const a = checkbox("a");
      const b = checkbox("b");
      const c = checkbox("c");
      await user.click(a);
      await user.click(b);
      const snapshot = () => {
        expect(checked(a)).toBe(checked(b));
        return {
          pair: checked(a),
          pair_pending: pair.pending(),
          third: checked(c),
          third_pending: third.pending(),
        };
      };
      const trace = [JSON.stringify({ state: snapshot() })];
      const record = (action: string) =>
        trace.push(JSON.stringify({ action, args: [], state: snapshot() }));
      const start = async (id: string) => {
        fireEvent.contextMenu(
          screen.getByRole("group", { name: `Item ${id}` })
        );
        await user.click(
          await screen.findByRole("menuitem", { name: "Archive" })
        );
        await user.keyboard("{Escape}");
      };
      await start("a");
      expect(pair.run).toHaveBeenCalledExactlyOnceWith(["a", "b"]);
      record("start_pair");
      await start("c");
      expect(third.run).toHaveBeenCalledOnce();
      record("start_third");
      await user.click(c);
      record("select_third");
      await act(async () => {
        if (outcome === "reject_pair") {
          pair.gate.reject(new Error("Try again"));
        } else {
          pair.gate.resolve(true);
        }
        await Promise.allSettled([pair.gate.promise]);
      });
      record(outcome);
      await act(async () => {
        third.gate.resolve(true);
        await third.gate.promise;
      });
      record("finish_third");
      execFileSync(
        "pnpm",
        [
          "exec",
          "spock",
          "trace",
          "spec/entity-row-overlap.spock",
          "-",
          "--max-hidden",
          "0",
          "--require-all-fields-every-state",
        ],
        {
          cwd: path.resolve(import.meta.dirname, "../../.."),
          input: trace.join("\n"),
        }
      );
    }
  );
});
