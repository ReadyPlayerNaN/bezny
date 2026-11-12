import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { atom, createStore } from "jotai";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  defineAdminEntity,
  AdminDataUnavailableError,
} from "../src/admin-data-adapter.js";
import type { AdminEntityForm } from "../src/admin-data-adapter.js";
import { useAdminEntityCommands } from "../src/admin-entity-commands.js";
import type { AdminCommand } from "../src/admin-entity-model.js";
import { createAdminEntityRegistry } from "../src/admin-entity-model.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";

const applications: AdminApplication[] = [];
let commands: readonly AdminCommand[] = [];
const Root = () => {
  const current = useAdminEntityCommands().pageCommands;
  useEffect(() => {
    commands = current;
  }, [current]);
  return <Outlet />;
};
const deferred = () => {
  const pending = Promise.withResolvers<null>();
  return { promise: pending.promise, resolve: () => pending.resolve(null) };
};
const nativeForm = () => {
  const form = screen.getByRole("textbox", { name: "Title" }).closest("form");
  if (!form) {
    throw new Error("Missing native form");
  }
  return form;
};
interface DocumentRecord {
  id: string;
  title: string;
}
const fixture = (form: Partial<AdminEntityForm> = {}) => {
  const store = createStore();
  const ready = atom(true);
  const state = { available: true, record: { id: "1", title: "Stored" } };
  const get = vi.fn<() => Promise<DocumentRecord>>(() =>
    Promise.resolve(state.record)
  );
  const update = vi.fn<
    (id: string, values: { title: string }) => Promise<DocumentRecord>
  >((_id, values) => {
    state.record = { id: "1", title: values.title.trim() };
    return Promise.resolve(state.record);
  });
  const create = vi.fn<(values: { title: string }) => Promise<DocumentRecord>>(
    (values) => Promise.resolve({ id: "2", ...values })
  );
  const definition = defineAdminEntity({
    adapter: {
      create,
      get,
      list: () => Promise.resolve({ items: [state.record], total: 1 }),
      update,
    },
    forms: {
      create: {
        defaultValues: { title: "New" },
        fields: [{ key: "title", label: "Title" }],
        ready,
        ...form,
        ...(form.afterSave === "stay" ? { afterSave: "detail" as const } : {}),
      },
      update: { fields: [{ key: "title", label: "Title" }], ready, ...form },
    },
    isMutationAvailable: () => state.available,
    key: "documents",
    label: "Documents",
    parseValues: (value: unknown) => {
      if (
        !value ||
        typeof value !== "object" ||
        !("title" in value) ||
        typeof value.title !== "string"
      ) {
        throw new Error("Invalid title");
      }
      return { title: value.title };
    },
    reference: (record: { id: string; title: string }) => ({
      id: record.id,
      label: record.title,
    }),
    singularLabel: "Document",
  });
  return { create, definition, get, ready, state, store, update };
};
const mount = async (path = "/documents/1/edit", source = fixture()) => {
  const app = createAdminApplication({
    Root,
    entities: [source.definition],
    history: createMemoryHistory({ initialEntries: [path] }),
    store: source.store,
  });
  applications.push(app);
  await act(async () => {
    await app.router.load();
    render(<AdminApplicationProvider application={app} />);
  });
  await screen.findByRole("textbox", { name: "Title" });
  return { ...source, app };
};
describe("native form policies", () => {
  beforeEach(() => {
    vi.spyOn(window, "scrollTo").mockReturnValue();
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
    for (const app of applications.splice(0)) {
      app.dispose();
    }
    commands = [];
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each(["create", "update"] as const)(
    "sends successful %s to the configured list with one write",
    async (view) => {
      const { app, create, update } = await mount(
        view === "create" ? "/documents/create" : "/documents/1/edit",
        fixture({ afterSave: "list" })
      );
      fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
        target: { value: "Changed" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(app.router.state.location.pathname).toBe("/documents")
      );
      expect(view === "create" ? create : update).toHaveBeenCalledOnce();
      expect(view === "create" ? update : create).not.toHaveBeenCalled();
      expect(
        view === "create"
          ? create.mock.calls[0]?.[0]
          : update.mock.calls[0]?.[1]
      ).toStrictEqual({ title: "Changed" });
    }
  );

  it("stays in the editor using the refreshed canonical record, and permits a second explicit save", async () => {
    const { app, update, get } = await mount(
      undefined,
      fixture({ afterSave: "stay" })
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "  Changed  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty(
        "value",
        "Changed"
      )
    );
    expect({
      path: app.router.state.location.pathname,
      reads: get.mock.calls.length,
      writes: update.mock.calls.length,
    }).toStrictEqual({ path: "/documents/1/edit", reads: 2, writes: 1 });
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Again" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect({
        disabled: Reflect.get(
          screen.getByRole("button", { name: "Save" }),
          "disabled"
        ),
        path: app.router.state.location.pathname,
        reads: get.mock.calls.length,
      }).toStrictEqual({ disabled: false, path: "/documents/1/edit", reads: 3 })
    );
    expect(update).toHaveBeenNthCalledWith(
      2,
      "1",
      { title: "Again" },
      expect.objectContaining({ initialRecord: { id: "1", title: "Changed" } })
    );
  });

  it("cancels edits to the list without a write", async () => {
    const { app, update, create } = await mount(
      undefined,
      fixture({ cancelDestination: "list" })
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Discard" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe("/documents")
    );
    expect(update).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("disables execution but preserves the same RHF draft during readiness loss", async () => {
    const { store, ready, update } = await mount();
    const input = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(input, { target: { value: "Unsaved" } });
    const save = commands.find((command) => command.id === "documents.save");
    const field = commands.find(
      (command) => command.id === "documents.field.title"
    );
    expect([save?.id, field?.id]).toStrictEqual([
      "documents.save",
      "documents.field.title",
    ]);
    await act(() => {
      store.set(ready, false);
    });
    expect({
      commands: commands.map((command) => command.id),
      disabled: Reflect.get(
        screen.getByRole("button", { name: "Save" }),
        "disabled"
      ),
      draft: Reflect.get(input, "value"),
      sameInput: screen.getByRole("textbox", { name: "Title" }) === input,
    }).toStrictEqual({
      commands: ["documents.cancel"],
      disabled: true,
      draft: "Unsaved",
      sameInput: true,
    });
    await act(async () => {
      await save?.execute();
      await field?.input?.execute("Stale command");
    });
    expect(update).not.toHaveBeenCalled();
    expect(input).toHaveProperty("value", "Unsaved");
    await act(() => {
      store.set(ready, true);
    });
    expect({
      disabled: Reflect.get(
        screen.getByRole("button", { name: "Save" }),
        "disabled"
      ),
      draft: Reflect.get(input, "value"),
      sameInput: screen.getByRole("textbox", { name: "Title" }) === input,
    }).toStrictEqual({ disabled: false, draft: "Unsaved", sameInput: true });
  });

  it("rechecks readiness after asynchronous validation", async () => {
    const gate = deferred();
    const { store, ready, update } = await mount(
      undefined,
      fixture({
        resolver: async (values) => {
          await gate.promise;
          return { errors: {}, values };
        },
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await act(() => {
      store.set(ready, false);
      gate.resolve();
    });
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty(
      "value",
      "Stored"
    );
  });

  it("keeps Cancel available while readiness is false", async () => {
    const { store, ready, update, app } = await mount(
      undefined,
      fixture({ cancelDestination: "list" })
    );
    await act(() => {
      store.set(ready, false);
    });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe("/documents")
    );
    expect(update).not.toHaveBeenCalled();
  });

  it.each(["create", "update"] as const)(
    "preserves default %s save navigation",
    async (view) => {
      const { app } = await mount(
        view === "create" ? "/documents/create" : "/documents/1/edit"
      );
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(app.router.state.location.pathname).toBe(
          view === "create" ? "/documents/2" : "/documents/1"
        )
      );
    }
  );

  it.each(["create", "update"] as const)(
    "preserves default %s Cancel navigation",
    async (view) => {
      const { app, update, create } = await mount(
        view === "create" ? "/documents/create" : "/documents/1/edit"
      );
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      await waitFor(() =>
        expect(app.router.state.location.pathname).toBe(
          view === "create" ? "/documents" : "/documents/1"
        )
      );
      expect(update).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    }
  );

  it("preserves failed-write drafts and retries only on explicit Save", async () => {
    const source = fixture({ afterSave: "stay" });
    source.update.mockRejectedValueOnce(new Error("Conflict"));
    const { update, app } = await mount(undefined, source);
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Retained" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("alert");
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty(
      "value",
      "Retained"
    );
    expect(update).toHaveBeenCalledOnce();
    expect(app.router.state.location.pathname).toBe("/documents/1/edit");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  });

  it("does not replay an acknowledged update after its authoritative refresh failed", async () => {
    const source = fixture({ afterSave: "stay" });
    const { update, get, app } = await mount(undefined, source);
    get.mockRejectedValueOnce(new Error("Read unavailable"));
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "  Committed  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const retry = await screen.findByRole("button", {
      name: "Retry loading records",
    });
    expect(update).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      true
    );
    fireEvent.click(retry);
    await expect(
      screen.findByRole("textbox", { name: "Title" })
    ).resolves.toHaveProperty("value", "Committed");
    expect(update).toHaveBeenCalledOnce();
    expect(app.router.state.location.pathname).toBe("/documents/1/edit");
  });

  it("reconciles acknowledged read recovery that finishes before effects subscribe", async () => {
    const { app, get, update } = await mount(
      undefined,
      fixture({ afterSave: "stay" })
    );
    get.mockRejectedValueOnce(new Error("Offline"));
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "  Canonical  " },
    });
    const save = commands.find((command) => command.id === "documents.save");
    if (!save) {
      throw new Error("Missing Save");
    }
    await act(async () => {
      await save.execute();
      await app.session.refresh();
    });
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty(
      "value",
      "Canonical"
    );
    expect(update).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      false
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update).toHaveBeenLastCalledWith(
      "1",
      { title: "Canonical" },
      expect.objectContaining({
        initialRecord: { id: "1", title: "Canonical" },
      })
    );
  });

  it.each(["create", "update"] as const)(
    "retries acknowledged %s navigation without replaying the write",
    async (view) => {
      const { app, create, update } = await mount(
        view === "create" ? "/documents/create" : undefined
      );
      const navigate = vi
        .spyOn(app.router, "navigate")
        .mockRejectedValueOnce(new Error("Navigation failed"));
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      const retry = await screen.findByRole("button", {
        name: "Finish saving",
      });
      expect(view === "create" ? create : update).toHaveBeenCalledOnce();
      expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
        "disabled",
        true
      );
      fireEvent.submit(nativeForm());
      navigate.mockRestore();
      fireEvent.click(retry);
      await waitFor(() =>
        expect(app.router.state.location.pathname).toBe(
          view === "create" ? "/documents/2" : "/documents/1"
        )
      );
      expect(view === "create" ? create : update).toHaveBeenCalledOnce();
    }
  );

  it.each(["create", "update"] as const)(
    "keeps %s fields editable with submit-only eligibility",
    async (view) => {
      const source = fixture({
        canSubmit: ({ values }) => String(values.title).trim().length > 0,
      });
      const { update, create } = await mount(
        view === "create" ? "/documents/create" : undefined,
        source
      );
      const retained = commands.find(
        (command) => command.id === "documents.save"
      );
      const input = screen.getByRole<HTMLInputElement>("textbox", {
        name: "Title",
      });
      fireEvent.change(input, { target: { value: "" } });
      expect({
        commands: commands.map(({ id }) => id),
        fieldDisabled: input.matches(":disabled"),
        saveDisabled: screen.getByRole<HTMLButtonElement>("button", {
          name: "Save",
        }).disabled,
      }).toStrictEqual({
        commands: ["documents.cancel", "documents.field.title"],
        fieldDisabled: false,
        saveDisabled: true,
      });
      await act(async () => {
        fireEvent.submit(nativeForm());
        await retained?.execute();
      });
      expect({
        creates: create.mock.calls.length,
        updates: update.mock.calls.length,
      }).toStrictEqual({ creates: 0, updates: 0 });
      fireEvent.change(input, { target: { value: "Now valid" } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(view === "create" ? create : update).toHaveBeenCalledOnce()
      );
      expect(
        view === "create"
          ? create.mock.calls[0]?.[0]
          : update.mock.calls[0]?.[1]
      ).toStrictEqual({ title: "Now valid" });
    }
  );

  it("locks conflicting native and retained commands before validation and through the write", async () => {
    const validation = deferred();
    const transport = deferred();
    const source = fixture({
      resolver: async (values) => {
        await validation.promise;
        return { errors: {}, values };
      },
    });
    source.update.mockImplementationOnce(async (_id, values) => {
      await transport.promise;
      return { id: "1", ...values };
    });
    const { app, update } = await mount(undefined, source);
    const retained = [...commands];
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Title",
    });
    fireEvent.change(input, { target: { value: "Captured" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      await retained.find(({ id }) => id === "documents.cancel")?.execute();
      await retained.find(({ id }) => id === "documents.save")?.execute();
      await retained
        .find(({ id }) => id === "documents.field.title")
        ?.input?.execute("Wrong");
    });
    expect({
      busy: screen
        .getByRole("button", { name: "Save" })
        .getAttribute("aria-busy"),
      cancel: screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" })
        .disabled,
      commands: commands.length,
      path: app.router.state.location.pathname,
      value: input.value,
      writes: update.mock.calls.length,
    }).toStrictEqual({
      busy: "true",
      cancel: true,
      commands: 0,
      path: "/documents/1/edit",
      value: "Captured",
      writes: 0,
    });
    await act(async () => {
      validation.resolve();
      await validation.promise;
    });
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect({
      cancel: screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" })
        .disabled,
      fields: input.matches(":disabled"),
    }).toStrictEqual({ cancel: true, fields: true });
    await act(async () => {
      transport.resolve();
      await transport.promise;
    });
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe("/documents/1")
    );
    expect(update.mock.calls[0]?.[1]).toStrictEqual({ title: "Captured" });
  });

  it("shows cancelling progress and unlocks the unchanged draft after navigation fails", async () => {
    const { app, update } = await mount();
    const gate = deferred();
    vi.spyOn(app.router, "navigate").mockImplementationOnce(async () => {
      await gate.promise;
      throw new Error("Navigation rejected");
    });
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Title",
    });
    fireEvent.change(input, { target: { value: "Draft retained" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect({
      busy: screen
        .getByRole("button", { name: "Cancel" })
        .getAttribute("aria-busy"),
      fields: input.matches(":disabled"),
      save: screen.getByRole<HTMLButtonElement>("button", { name: "Save" })
        .disabled,
    }).toStrictEqual({ busy: "true", fields: true, save: true });
    fireEvent.submit(nativeForm());
    await act(async () => {
      gate.resolve();
      await gate.promise;
    });
    await screen.findByRole("alert");
    expect({
      fields: input.matches(":disabled"),
      save: screen.getByRole<HTMLButtonElement>("button", { name: "Save" })
        .disabled,
      value: input.value,
      writes: update.mock.calls.length,
    }).toStrictEqual({
      fields: false,
      save: false,
      value: "Draft retained",
      writes: 0,
    });
  });

  it("cannot redirect after external navigation while a write is still pending", async () => {
    const gate = deferred();
    const source = fixture({ afterSave: "list" });
    source.update.mockImplementationOnce(async (_id, values) => {
      await gate.promise;
      return { id: "1", ...values };
    });
    const { app, update } = await mount(undefined, source);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    await act(async () => {
      await app.router.navigate({ to: "/documents/1" });
    });
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe("/documents/1")
    );
    await act(() => {
      gate.resolve();
    });
    expect(app.router.state.location.pathname).toBe("/documents/1");
    expect(update).toHaveBeenCalledOnce();
  });

  it("retains the focused editor and dirty origin through a delayed refresh", async () => {
    const { app, get, update } = await mount();
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Title",
    });
    fireEvent.change(input, { target: { value: "Draft" } });
    input.focus();
    const gate = deferred();
    get.mockImplementationOnce(async () => {
      await gate.promise;
      return { id: "1", title: "New server value" };
    });
    let refresh: Promise<void> | undefined;
    act(() => {
      refresh = app.session.refresh();
    });
    expect({
      connected: input.isConnected,
      fields: input.matches(":disabled"),
      focus: document.activeElement,
      save: screen.getByRole<HTMLButtonElement>("button", { name: "Save" })
        .disabled,
      value: input.value,
    }).toStrictEqual({
      connected: true,
      fields: false,
      focus: input,
      save: true,
      value: "Draft",
    });
    fireEvent.change(input, { target: { value: "Edited during reload" } });
    await act(async () => {
      gate.resolve();
      await refresh;
    });
    expect({
      focus: document.activeElement,
      node: screen.getByRole("textbox", { name: "Title" }),
      value: input.value,
    }).toStrictEqual({
      focus: input,
      node: input,
      value: "Edited during reload",
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update).toHaveBeenCalledWith(
      "1",
      { title: "Edited during reload" },
      expect.objectContaining({ initialRecord: { id: "1", title: "Stored" } })
    );
  });

  it("retains the focused draft through a failed reload and read-only retry", async () => {
    const { app, get, update } = await mount();
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Title",
    });
    fireEvent.change(input, { target: { value: "Still editing" } });
    input.focus();
    get.mockRejectedValueOnce(new Error("Private read failure"));
    await act(async () => {
      await app.session.refresh();
    });
    expect({
      connected: input.isConnected,
      focus: document.activeElement,
      save: screen.getByRole<HTMLButtonElement>("button", { name: "Save" })
        .disabled,
      value: input.value,
    }).toStrictEqual({
      connected: true,
      focus: input,
      save: true,
      value: "Still editing",
    });
    expect(screen.queryByText("Private read failure")).toBeNull();
    await act(async () => {
      await app.session.refresh();
    });
    expect({
      node: screen.getByRole("textbox", { name: "Title" }),
      value: input.value,
      writes: update.mock.calls.length,
    }).toStrictEqual({ node: input, value: "Still editing", writes: 0 });
    expect(screen.getByRole("button", { name: "Save" })).toHaveProperty(
      "disabled",
      false
    );
  });

  it("discards retained drafts when a read explicitly reports authority loss", async () => {
    const { app, get } = await mount();
    const input = screen.getByRole("textbox", { name: "Title" });
    fireEvent.change(input, { target: { value: "Private draft" } });
    get.mockRejectedValueOnce(new AdminDataUnavailableError());
    await act(async () => {
      await app.session.refresh();
    });
    expect({
      connected: input.isConnected,
      field: screen.queryByRole("textbox", { name: "Title" }),
      records: app.store.get(app.session.snapshotAtom).items,
    }).toStrictEqual({ connected: false, field: null, records: [] });
  });

  it("discards drafts on entity authorization revocation even when ready", async () => {
    const { state, app, update } = await mount();
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Private draft" },
    });
    state.available = false;
    await act(async () => {
      await app.session.refresh();
    });
    await screen.findByText("Entity unavailable.");
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
    state.available = true;
    await act(async () => {
      await app.session.refresh();
    });
    await expect(
      screen.findByRole("textbox", { name: "Title" })
    ).resolves.toHaveProperty("value", "Stored");
    expect(update).not.toHaveBeenCalled();
  });

  it("drops late field derivation while readiness is false", async () => {
    const gate = deferred();
    const deriveValues = vi.fn<() => Promise<{ title: string }>>(async () => {
      await gate.promise;
      return { title: "Late derived" };
    });
    const { store, ready, update } = await mount(
      undefined,
      fixture({ fields: [{ deriveValues, key: "title", label: "Title" }] })
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), {
      target: { value: "Operator draft" },
    });
    await waitFor(() => expect(deriveValues).toHaveBeenCalledOnce());
    await act(() => {
      store.set(ready, false);
      gate.resolve();
    });
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveProperty(
      "value",
      "Operator draft"
    );
    expect(update).not.toHaveBeenCalled();
  });

  it.each(["afterSave", "cancelDestination"])(
    "rejects invalid JavaScript %s policies",
    (key) => {
      const { definition } = fixture();
      const form = definition.forms?.update;
      if (!form) {
        throw new Error("Missing test form");
      }
      Reflect.set(form, key, "elsewhere");
      expect(() => createAdminEntityRegistry([definition])).toThrow(
        "Invalid form destination"
      );
    }
  );

  it("rejects stay-on-create at registration rather than permitting repeated creation", () => {
    const { definition } = fixture();
    expect(() =>
      createAdminEntityRegistry([
        {
          ...definition,
          forms: {
            ...definition.forms,
            create: { afterSave: "stay", fields: [] },
          },
        },
      ])
    ).toThrow("stay");
  });
});
