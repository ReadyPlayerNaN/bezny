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
import { Fragment, StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  adminActionRequestAtom,
  requestAdminAction,
} from "../src/admin-action-request.js";
import { defineAdminEntity } from "../src/admin-data-adapter.js";
import { AdminDefaultListPage } from "../src/admin-default-pages.js";
import { useAdminEntityContext } from "../src/admin-entity-context.js";
import { adminSelectionAtom } from "../src/admin-entity-model.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";

const apps: AdminApplication[] = [];
const DuplicateList = () => (
  <>
    <AdminDefaultListPage />
    <AdminDefaultListPage />
  </>
);
const ReplacementList = () => {
  const { data } = useAdminEntityContext();
  const record = data?.items[0]?.data;
  const revision =
    record && typeof record === "object" && "revision" in record
      ? String(record.revision)
      : "";
  return <AdminDefaultListPage key={revision} />;
};
const setup = async (
  selection = false,
  duplicate = false,
  strict = false,
  replace = false
) => {
  const state = {
    failAfterWrite: false,
    gate: null as Promise<null> | null,
    ids: ["first", "second"],
    readError: false,
    reads: 0,
    writes: [] as (readonly string[])[],
  };
  const entity = defineAdminEntity({
    actions: [
      {
        id: "run",
        label: () => "Run",
        operation: {
          execute: (scope) => {
            state.writes.push(scope.ids);
            state.readError = state.failAfterWrite;
            return Promise.resolve({ message: "Completed" });
          },
          input: {
            defaultValues: { note: "Draft" },
            fields: [{ key: "note", label: "Note" }],
          },
        },
        target: selection ? "selection" : "record",
      },
    ],
    adapter: {
      get: (id) => Promise.resolve({ id, label: id }),
      list: async () => {
        state.reads += 1;
        await state.gate;
        if (state.readError) {
          throw new Error("Read unavailable");
        }
        return {
          items: state.ids.map((id) => ({
            id,
            label: id,
            revision: state.reads,
          })),
          total: state.ids.length,
        };
      },
    },
    key: "records",
    label: "Records",
    parseValues: (value: unknown) => value,
    reference: (row: { id: string; label: string }) => row,
    singularLabel: "Record",
    ...(replace ? { screens: { list: ReplacementList } } : {}),
    ...(duplicate ? { screens: { list: DuplicateList } } : {}),
  });
  const app = createAdminApplication({
    Root: Outlet,
    entities: [entity],
    history: createMemoryHistory({ initialEntries: ["/records"] }),
  });
  apps.push(app);
  await app.router.load();
  const Container = strict ? StrictMode : Fragment;
  const mounted = render(
    <Container>
      <AdminApplicationProvider application={app} />
    </Container>
  );
  if (selection) {
    act(() =>
      app.store.set(adminSelectionAtom, {
        entity: "records",
        ids: ["first", "second"],
      })
    );
  }
  const rows = await within(mounted.container).findAllByRole("group", {
    name: "Item second",
  });
  const row = rows.at(-1);
  if (!row) {
    throw new Error("Missing native row");
  }
  row.focus();
  fireEvent.contextMenu(row);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Run" }));
  const dialog = await screen.findByRole("dialog");
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await act(() => drainRadixClose(0));
  return { app, dialog, mounted, row, state };
};
const replacementRow = () => {
  const row = document.querySelector('fieldset[aria-label="Item second"]');
  if (!(row instanceof HTMLFieldSetElement)) {
    throw new Error("Missing second row");
  }
  return row;
};
const close = async (dialog: HTMLElement, name = "Cancel") => {
  fireEvent.click(within(dialog).getByRole("button", { name }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await act(() => drainRadixClose(0));
};

describe("native row action return focus", () => {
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

  it.each([false, true])(
    "restores the actual menu row on ordinary Cancel (selection=%s)",
    async (selection) => {
      const { dialog, row, state } = await setup(selection);
      await close(dialog);
      expect(document.activeElement).toBe(row);
      expect(state.writes).toStrictEqual([]);
    }
  );

  it.each([false, true])(
    "restores the actual replacement after successful refresh (selection=%s)",
    async (selection) => {
      const { dialog, row, state } = await setup(selection, false, false, true);
      const gate = Promise.withResolvers<null>();
      state.gate = gate.promise;
      state.ids.reverse();
      fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
      await waitFor(() => expect(state.reads).toBe(2));
      expect(row.isConnected).toBeTruthy();
      await act(async () => {
        gate.resolve(null);
        await gate.promise;
      });
      await within(dialog).findByText("Completed");
      const replacement = replacementRow();
      expect(replacement).not.toBe(row);
      expect(document.activeElement).not.toBe(replacement);
      await close(dialog, "Done");
      expect(document.activeElement).toBe(replacement);
      expect(state.writes).toStrictEqual([
        selection ? ["first", "second"] : ["second"],
      ]);
    }
  );

  it.each([false, true])(
    "restores the actual replacement after repeated read-only recovery (selection=%s)",
    async (selection) => {
      const { dialog, row, state } = await setup(selection, false, false, true);
      state.failAfterWrite = true;
      fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
      const retry = await within(dialog).findByRole("button", {
        name: "Retry loading records",
      });
      await waitFor(() => expect(retry).toHaveProperty("disabled", false));
      expect(row.isConnected).toBeTruthy();
      fireEvent.click(retry);
      await waitFor(() => expect(state.reads).toBe(3));
      await waitFor(() => expect(retry).toHaveProperty("disabled", false));
      state.readError = false;
      state.ids.reverse();
      fireEvent.click(retry);
      await waitFor(() =>
        expect(
          screen.queryByRole("button", { name: "Retry loading records" })
        ).toBeNull()
      );
      const replacement = replacementRow();
      await close(dialog, "Done");
      expect(document.activeElement).toBe(replacement);
      expect(state.writes).toHaveLength(1);
      expect(state.reads).toBe(4);
    }
  );

  it.each([false, true])(
    "preserves ref leases through StrictMode and refresh (selection=%s)",
    async (selection) => {
      const { app, dialog, row, state } = await setup(
        selection,
        false,
        true,
        true
      );
      const gate = Promise.withResolvers<null>();
      state.gate = gate.promise;
      let refreshed: ReturnType<typeof app.session.refresh> | undefined;
      act(() => {
        refreshed = app.session.refresh();
      });
      await waitFor(() =>
        expect(app.store.get(app.session.snapshotAtom).refreshing).toBeTruthy()
      );
      expect(row.isConnected).toBeTruthy();
      await act(async () => {
        gate.resolve(null);
        await refreshed;
      });
      const replacement = replacementRow();
      expect(replacement).not.toBe(row);
      await close(dialog);
      expect(document.activeElement).toBe(replacement);
      expect(state.writes).toStrictEqual([]);
    }
  );

  it("preserves the native row itself across a same-resource refresh", async () => {
    const { app, dialog, row, state } = await setup();
    await act(async () => {
      await app.session.refresh();
    });
    expect(replacementRow()).toBe(row);
    await close(dialog);
    expect(document.activeElement).toBe(row);
    expect(state.writes).toStrictEqual([]);
  });

  it("does not choose another row when the origin disappears", async () => {
    const { dialog, state } = await setup();
    state.ids = ["first"];
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    await within(dialog).findByText("Completed");
    await close(dialog, "Done");
    expect(document.activeElement).not.toBe(
      screen.getByRole("group", { name: "Item first" })
    );
    expect(state.writes).toStrictEqual([["second"]]);
  });

  it("fails closed for duplicate native row origins", async () => {
    const { dialog, state } = await setup(false, true);
    await close(dialog);
    for (const row of screen.getAllByRole("group", { name: "Item second" })) {
      expect(document.activeElement).not.toBe(row);
    }
    expect(state.writes).toStrictEqual([]);
  });

  it("does not resolve an origin from another session", async () => {
    const first = await setup();
    const origin = first.app.store.get(adminActionRequestAtom)?.returnFocus;
    expect(origin).toBeTypeOf("function");
    await close(first.dialog);
    act(() => first.app.pause());
    const second = await setup();
    expect(second.row.isConnected).toBeTruthy();
    expect(typeof origin === "function" ? origin() : undefined).toBeNull();
  });

  it("preserves an explicit resolver over an open native row origin", async () => {
    const { app, dialog, row, state } = await setup();
    const request = app.store.get(adminActionRequestAtom);
    if (!request) {
      throw new Error("Missing native request");
    }
    await close(dialog);
    const button = document.createElement("button");
    button.textContent = "Explicit origin";
    document.body.append(button);
    fireEvent.contextMenu(row);
    act(() =>
      requestAdminAction(request.action, request.scope, "record", () => button)
    );
    const reopened = await screen.findByRole("dialog");
    await close(reopened);
    expect(document.activeElement).toBe(button);
    expect(state.writes).toStrictEqual([]);
    button.remove();
  });

  it.each(["query", "route", "pause", "dispose"] as const)(
    "revokes row focus on %s",
    async (mode) => {
      const { app, dialog, row, state } = await setup();
      const focus = vi.spyOn(row, "focus");
      await act(async () => {
        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
        if (mode === "query") {
          await app.router.navigate({
            params: { entity: "records" },
            search: { page: 2 },
            to: "/$entity",
          });
        } else if (mode === "route") {
          await app.router.navigate({
            params: { entity: "records", recordId: "first" },
            to: "/$entity/$recordId",
          });
        } else if (mode === "pause") {
          app.pause();
          app.connect();
          await app.router.load();
        } else {
          app.dispose();
        }
      });
      await act(() => drainRadixClose(0));
      expect(focus).not.toHaveBeenCalled();
      expect(state.writes).toStrictEqual([]);
    }
  );
});
