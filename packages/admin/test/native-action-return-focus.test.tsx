import { setTimeout as drainRadixClose } from "node:timers/promises";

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
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AdminBuildingBlocksProvider,
  DefaultAdminPage,
} from "../src/admin-building-blocks.js";
import type { AdminPageProps } from "../src/admin-building-blocks.js";
import { defineAdminEntity } from "../src/admin-data-adapter.js";
import { AdminDefaultDetailPage } from "../src/admin-default-pages.js";
import { useAdminEntityContext } from "../src/admin-entity-context.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";
import { readAdminNativeActionOrigin } from "../src/admin-native-action-origin.js";

const apps: AdminApplication[] = [];
const DuplicateMenuPage = ({ actions, children, ...props }: AdminPageProps) => (
  <DefaultAdminPage {...props} actions={actions}>
    {actions}
    {children}
  </DefaultAdminPage>
);
const DuplicateMenuRoot = () => (
  <AdminBuildingBlocksProvider components={{ Page: DuplicateMenuPage }}>
    <Outlet />
  </AdminBuildingBlocksProvider>
);
const ReplacementDetail = () => {
  const { data } = useAdminEntityContext();
  const record = data?.items[0]?.data;
  const revision =
    record && typeof record === "object" && "revision" in record
      ? String(record.revision)
      : "";
  return <AdminDefaultDetailPage key={revision} />;
};
const setup = async (duplicate = false, replace = false) => {
  const state = {
    failAfterWrite: false,
    gate: null as Promise<null> | null,
    missing: false,
    readError: false,
    reads: 0,
    writes: 0,
  };
  const entity = defineAdminEntity({
    actions: [
      {
        id: "run",
        label: () => "Run",
        operation: {
          execute: () => {
            state.writes += 1;
            state.readError = state.failAfterWrite;
            return Promise.resolve({ message: "Completed" });
          },
          input: {
            defaultValues: { note: "Draft" },
            fields: [{ key: "note", label: "Note" }],
          },
        },
        target: "record",
      },
    ],
    adapter: {
      get: async (id) => {
        state.reads += 1;
        await state.gate;
        if (state.readError) {
          throw new Error("Read unavailable");
        }
        return state.missing
          ? null
          : { id, label: "First", revision: state.reads };
      },
      list: () =>
        Promise.resolve({
          items: [{ id: "first", label: "First" }],
          total: 1,
        }),
    },
    key: "records",
    label: "Records",
    parseValues: (value: unknown) => value,
    reference: (row: { id: string; label: string }) => row,
    singularLabel: "Record",
    ...(replace ? { screens: { detail: ReplacementDetail } } : {}),
  });
  const app = createAdminApplication({
    Root: duplicate ? DuplicateMenuRoot : Outlet,
    entities: [entity],
    history: createMemoryHistory({ initialEntries: ["/records/first"] }),
  });
  apps.push(app);
  await app.router.load();
  const mounted = render(<AdminApplicationProvider application={app} />);
  const [trigger] = await within(mounted.container).findAllByRole("button", {
    name: "Actions",
  });
  if (!trigger) {
    throw new Error("Missing native Actions menu");
  }
  const user = userEvent.setup();
  await user.click(trigger);
  await user.click(await screen.findByRole("menuitem", { name: "Run" }));
  const dialog = await screen.findByRole("dialog");
  return { app, dialog, mounted, state, trigger, user };
};
const currentTrigger = () => {
  const trigger = document.querySelector('button[aria-haspopup="menu"]');
  if (!(trigger instanceof HTMLButtonElement)) {
    throw new Error("Missing native trigger");
  }
  return trigger;
};

describe("native detail action return focus", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "scrollTo").mockImplementation(() => {});
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn<() => void>();
        unobserve = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
      }
    );
  });
  afterEach(() => {
    cleanup();
    for (const app of apps.splice(0)) {
      app.dispose();
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(["Cancel", "Escape"] as const)(
    "restores the original trigger on ordinary %s",
    async (close) => {
      const { trigger, dialog, state } = await setup();
      if (close === "Cancel") {
        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      } else {
        fireEvent.keyDown(document, { key: "Escape" });
      }
      await waitFor(() => expect(document.activeElement).toBe(trigger));
      expect(state.writes).toBe(0);
    }
  );

  it("restores the replacement after a successful authoritative refresh", async () => {
    const { state, dialog, trigger } = await setup(false, true);
    const gate = Promise.withResolvers<null>();
    state.gate = gate.promise;
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    await waitFor(() => expect(state.reads).toBe(2));
    expect(trigger.isConnected).toBeTruthy();
    await act(async () => {
      gate.resolve(null);
      await gate.promise;
    });
    await within(dialog).findByText("Completed");
    const replacement = currentTrigger();
    expect(replacement).not.toBe(trigger);
    expect(replacement.isConnected).toBeTruthy();
    expect(document.activeElement).not.toBe(replacement);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(replacement));
    expect(state.writes).toBe(1);
  });

  it("restores the replacement after repeated read-only recovery without replay", async () => {
    const { state, dialog, trigger } = await setup(false, true);
    state.failAfterWrite = true;
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    const retry = await within(dialog).findByRole("button", {
      name: "Retry loading records",
    });
    expect({
      originalConnected: trigger.isConnected,
      reads: state.reads,
    }).toStrictEqual({ originalConnected: true, reads: 2 });
    fireEvent.click(retry);
    await waitFor(() => expect(state.reads).toBe(3));
    await waitFor(() => expect(retry).toHaveProperty("disabled", false));
    state.readError = false;
    fireEvent.click(retry);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Retry loading records" })
      ).toBeNull()
    );
    await within(dialog).findByText("Completed");
    const replacement = currentTrigger();
    expect(replacement).not.toBe(trigger);
    expect(replacement.isConnected).toBeTruthy();
    expect(document.activeElement).not.toBe(replacement);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(replacement));
    expect(state.writes).toBe(1);
  });

  it("preserves detail focus when an ignored collection query does not change its request key", async () => {
    const { app, trigger, dialog, state } = await setup();
    const { key } = app.store.get(app.session.snapshotAtom);
    await act(async () => {
      await app.router.navigate({
        params: { entity: "records", recordId: "first" },
        search: { pageSize: 50 },
        to: "/$entity/$recordId",
      });
    });
    expect(app.store.get(app.session.snapshotAtom).key).toBe(key);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(state.writes).toBe(0);
  });

  it("revokes a cancelled origin before a synchronous pause/reconnect to the same key", async () => {
    const { app, trigger, dialog, state } = await setup();
    const { key } = app.store.get(app.session.snapshotAtom);
    const focus = vi.spyOn(trigger, "focus");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      app.pause();
      app.connect();
      await app.router.load();
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(() => drainRadixClose(0));
    expect(app.store.get(app.session.snapshotAtom).key).toBe(key);
    expect(focus).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(currentTrigger());
    expect(state.writes).toBe(0);
  });

  it("does not guess another control when recovery no longer has a native trigger", async () => {
    const { app, trigger, dialog, state } = await setup();
    const focus = vi.spyOn(trigger, "focus");
    state.missing = true;
    await act(async () => {
      await app.session.refresh();
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(() => drainRadixClose(0));
    expect(trigger.isConnected).toBeFalsy();
    expect(document.querySelector('button[aria-haspopup="menu"]')).toBeNull();
    expect(focus).not.toHaveBeenCalled();
    expect(state.writes).toBe(0);
  });

  it("keeps independent applications' native origins separate", async () => {
    const first = await setup();
    fireEvent.click(
      within(first.dialog).getByRole("button", { name: "Cancel" })
    );
    await waitFor(() => expect(document.activeElement).toBe(first.trigger));
    const second = await setup(false, true);
    const firstFocus = vi.spyOn(first.trigger, "focus");
    second.state.failAfterWrite = true;
    fireEvent.click(within(second.dialog).getByRole("button", { name: "Run" }));
    const retry = await within(second.dialog).findByRole("button", {
      name: "Retry loading records",
    });
    second.state.readError = false;
    fireEvent.click(retry);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Retry loading records" })
      ).toBeNull()
    );
    const replacement = second.mounted.container.querySelector(
      'button[aria-haspopup="menu"]'
    );
    expect(replacement).not.toBe(second.trigger);
    fireEvent.click(
      within(second.dialog).getByRole("button", { name: "Cancel" })
    );
    await waitFor(() => expect(document.activeElement).toBe(replacement));
    expect(firstFocus).not.toHaveBeenCalled();
    expect({
      detachedOrigin: readAdminNativeActionOrigin(
        second.trigger,
        second.app.session
      ),
      firstWrites: first.state.writes,
      foreignOrigin: readAdminNativeActionOrigin(
        first.trigger,
        second.app.session
      ),
      secondWrites: second.state.writes,
    }).toStrictEqual({
      detachedOrigin: undefined,
      firstWrites: 0,
      foreignOrigin: undefined,
      secondWrites: 1,
    });
  });

  it("fails closed when a custom page duplicates the native menu", async () => {
    const { dialog, mounted, state } = await setup(true);
    const triggers = [
      ...mounted.container.querySelectorAll<HTMLButtonElement>(
        'button[aria-haspopup="menu"]'
      ),
    ];
    const focus = triggers.map((trigger) => vi.spyOn(trigger, "focus"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(() => drainRadixClose(0));
    expect(triggers).toHaveLength(2);
    expect(focus.map((spy) => spy.mock.calls.length)).toStrictEqual([0, 0]);
    expect(state.writes).toBe(0);
  });

  it.each([
    "route",
    "record",
    "locale",
    "pause",
    "reconnect",
    "dispose",
    "unmount",
  ] as const)("revokes the native origin after %s", async (transition) => {
    const { app, mounted, trigger, state } = await setup();
    const focus = vi.spyOn(trigger, "focus");
    await act(async () => {
      switch (transition) {
        case "route": {
          await app.router.navigate({
            params: { entity: "records" },
            to: "/$entity",
          });
          break;
        }
        case "record": {
          await app.router.navigate({
            params: { entity: "records", recordId: "second" },
            to: "/$entity/$recordId",
          });
          break;
        }
        case "locale": {
          await app.i18n.changeLanguage("cs");
          break;
        }
        case "pause": {
          app.pause();
          break;
        }
        case "reconnect": {
          app.pause();
          app.connect();
          await app.router.load();
          break;
        }
        case "dispose": {
          app.dispose();
          break;
        }
        case "unmount": {
          mounted.unmount();
          break;
        }
        default: {
          throw new Error("Unknown transition");
        }
      }
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await act(() => drainRadixClose(0));
    expect(focus).not.toHaveBeenCalled();
    expect(state.writes).toBe(0);
  });
});
