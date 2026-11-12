import { setTimeout as waitForRadixClose } from "node:timers/promises";

import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import { useAdminEntityCommands } from "../src/admin-entity-commands.js";
import { useAdminEntityContext } from "../src/admin-entity-context.js";
import type { AdminManagedAction } from "../src/admin-entity-model.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";

const apps: AdminApplication[] = [];
let commands: ReturnType<typeof useAdminEntityCommands> | null = null;
const Root = () => {
  const catalog = useAdminEntityCommands();
  useEffect(() => {
    commands = catalog;
  });
  return <Outlet />;
};
const TargetRows = () => {
  const { data } = useAdminEntityContext();
  return data?.status === "ready" ? (
    data.items.map((item) => (
      <button
        id={`return-${item.id}`}
        key={`${item.id}:${item.label}`}
        type="button"
      >
        Return {item.id}
      </button>
    ))
  ) : (
    <p>Loading target anchors</p>
  );
};
const setup = async () => {
  const state = { gate: null as Promise<null> | null, reads: 0 };
  const execute = vi
    .fn<AdminManagedAction["execute"]>()
    .mockResolvedValue({ message: "Completed" });
  const entity = defineAdminEntity({
    actions: [
      {
        id: "run",
        label: () => "Run",
        operation: { confirm: () => "Run the captured record?", execute },
        target: "selection",
      },
    ],
    adapter: {
      list: async () => {
        state.reads += 1;
        await state.gate;
        return {
          items: [{ id: "first", label: `First revision ${state.reads}` }],
          total: 1,
        };
      },
    },
    key: "records",
    label: "Records",
    parseValues: (value: unknown) => value,
    reference: (row: { id: string; label: string }) => row,
    screens: { list: TargetRows },
    singularLabel: "Record",
  });
  const app = createAdminApplication({
    Root,
    entities: [entity, { ...entity, key: "other" }],
    history: createMemoryHistory({ initialEntries: ["/records"] }),
  });
  apps.push(app);
  await app.router.load();
  const mounted = render(<AdminApplicationProvider application={app} />);
  await screen.findByRole("button", { name: "Return first" });
  return { app, execute, mounted, state };
};
const open = async (
  returnFocus: HTMLElement | null | (() => HTMLElement | null)
) => {
  const command = commands?.forRecords(["first"], { returnFocus })[0];
  if (!command) {
    throw new Error("Missing managed action");
  }
  await act(async () => {
    await command.execute();
  });
  return screen.findByRole("dialog");
};
const complete = async (
  source: Awaited<ReturnType<typeof setup>>,
  dialog: HTMLElement
) => {
  const gate = Promise.withResolvers<null>();
  source.state.gate = gate.promise;
  fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
  await waitFor(() => expect(source.state.reads).toBe(2));
  await act(async () => {
    gate.resolve(null);
    await gate.promise;
  });
  await within(dialog).findByText("Completed");
};

describe("managed action return focus", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "scrollTo").mockImplementation(() => {});
    vi.stubGlobal(
      "ResizeObserver",
      class {
        disconnect = vi.fn<() => void>();
        observe = vi.fn<() => void>();
        unobserve = vi.fn<() => void>();
      }
    );
  });
  afterEach(() => {
    cleanup();
    for (const app of apps.splice(0)) {
      app.dispose();
    }
    commands = null;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("resolves the replacement row only when the completed managed dialog closes", async () => {
    const source = await setup();
    const original = screen.getByRole("button", { name: "Return first" });
    const resolve = vi.fn<() => HTMLElement | null>(() =>
      document.querySelector("#return-first")
    );
    const dialog = await open(resolve);
    expect(resolve).not.toHaveBeenCalled();
    await complete(source, dialog);
    expect(original.isConnected).toBeFalsy();
    const replacement = document.querySelector("#return-first");
    expect(replacement?.isConnected).toBeTruthy();
    expect(resolve).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(replacement));
    expect({
      resolutions: resolve.mock.calls.length,
      writes: source.execute.mock.calls.length,
    }).toStrictEqual({ resolutions: 1, writes: 1 });
  });

  it.each(["Cancel", "Escape"] as const)(
    "resolves current focus after ordinary %s without executing a mutation",
    async (close) => {
      const source = await setup();
      const target = screen.getByRole("button", { name: "Return first" });
      const resolve = vi.fn<() => HTMLElement | null>(() => target);
      const dialog = await open(resolve);
      if (close === "Cancel") {
        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      } else {
        fireEvent.keyDown(document, { key: "Escape" });
      }
      await waitFor(() => expect(document.activeElement).toBe(target));
      expect(resolve).toHaveBeenCalledOnce();
      expect(source.execute).not.toHaveBeenCalled();
    }
  );

  it("preserves existing connected HTMLElement callers", async () => {
    await setup();
    const target = screen.getByRole("button", { name: "Return first" });
    const dialog = await open(target);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(target));
  });

  it.each(["null", "detached"] as const)(
    "does not infer an arbitrary replacement when the resolver returns %s",
    async (absent) => {
      const source = await setup();
      const original = screen.getByRole("button", { name: "Return first" });
      const resolve = vi.fn<() => HTMLElement | null>(() =>
        absent === "null" ? null : original
      );
      const dialog = await open(resolve);
      await complete(source, dialog);
      expect(original.isConnected).toBeFalsy();
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(resolve).toHaveBeenCalledOnce());
      expect(document.activeElement).not.toBe(
        document.querySelector("#return-first")
      );
    }
  );

  it("revokes focus if Cancel is followed by a same-key auth transition before Radix closes", async () => {
    const source = await setup();
    const { key } = source.app.store.get(source.app.session.snapshotAtom);
    const resolve = vi.fn<() => HTMLElement | null>(() =>
      document.querySelector("#return-first")
    );
    const dialog = await open(resolve);
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      source.app.pause();
      source.app.connect();
      await source.app.router.load();
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(() => waitForRadixClose(0));
    expect(source.app.store.get(source.app.session.snapshotAtom).key).toBe(key);
    expect(resolve).not.toHaveBeenCalled();
    expect(source.execute).not.toHaveBeenCalled();
  });

  it.each([
    "route",
    "query",
    "locale",
    "pause",
    "same-key-reconnect",
    "dispose",
    "unmount",
  ] as const)(
    "does not invoke the old resolver after %s",
    async (transition) => {
      const source = await setup();
      const resolve = vi.fn<() => HTMLElement | null>(() =>
        document.querySelector("#return-first")
      );
      await open(resolve);
      await act(async () => {
        switch (transition) {
          case "route": {
            await source.app.router.navigate({
              params: { entity: "other" },
              to: "/$entity",
            });
            break;
          }
          case "query": {
            await source.app.router.navigate({
              params: { entity: "records" },
              search: { pageSize: 50 },
              to: "/$entity",
            });
            break;
          }
          case "locale": {
            await source.app.i18n.changeLanguage("cs");
            break;
          }
          case "pause": {
            source.app.pause();
            break;
          }
          case "same-key-reconnect": {
            source.app.pause();
            source.app.connect();
            await source.app.router.load();
            break;
          }
          case "dispose": {
            source.app.dispose();
            break;
          }
          case "unmount": {
            source.mounted.unmount();
            break;
          }
          default: {
            throw new Error("Unknown focus transition");
          }
        }
      });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      // Drain Radix's zero-delay close-auto-focus task; this is not a timing assertion.
      await act(() => waitForRadixClose(0));
      expect(resolve).not.toHaveBeenCalled();
      expect(source.execute).not.toHaveBeenCalled();
    }
  );
});
