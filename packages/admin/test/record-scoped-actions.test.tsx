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
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminActionRequestAtom } from "../src/admin-action-request.js";
import { defineAdminEntity } from "../src/admin-data-adapter.js";
import { useAdminEntityCommands } from "../src/admin-entity-commands.js";
import type {
  AdminActionInput,
  AdminManagedAction,
} from "../src/admin-entity-model.js";
import { adminSelectionAtom } from "../src/admin-entity-model.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";

interface DocumentRecord {
  id: string;
  metadata: { name: string; revision: number; editable: boolean };
}
const readDocumentMetadata = (value: unknown) => {
  if (typeof value !== "object" || value === null || !("metadata" in value)) {
    throw new Error("Expected document data");
  }
  const { metadata } = value;
  if (
    typeof metadata !== "object" ||
    metadata === null ||
    !("name" in metadata) ||
    typeof metadata.name !== "string" ||
    !("revision" in metadata) ||
    typeof metadata.revision !== "number" ||
    !("editable" in metadata) ||
    typeof metadata.editable !== "boolean"
  ) {
    throw new Error("Expected document metadata");
  }
  return {
    editable: metadata.editable,
    name: metadata.name,
    revision: metadata.revision,
  };
};
const apps: AdminApplication[] = [];
let commands: ReturnType<typeof useAdminEntityCommands> | null = null;
const Root = () => {
  const catalog = useAdminEntityCommands();
  useEffect(() => {
    commands = catalog;
  });
  return <Outlet />;
};
const setup = async (path = "/documents", scoped = true) => {
  const state = {
    available: true,
    checkAvailability: null as (() => void) | null,
    error: false,
    initialize: null as (() => void) | null,
    reads: 0,
    rows: [
      { id: "first", metadata: { editable: true, name: "Alpha", revision: 1 } },
      {
        id: "second",
        metadata: { editable: false, name: "Beta", revision: 2 },
      },
    ],
  };
  const defaults = vi.fn<() => Record<string, string>>(() => ({
    name: "Static",
    notes: "",
    password: "",
  }));
  const project = vi.fn<NonNullable<AdminActionInput["readValues"]>>(
    (context) => {
      state.initialize?.();
      return {
        ignored: "not-registered",
        name: context.records
          .map((item) => readDocumentMetadata(item.data).name)
          .join(", "),
        password: "never-prefill",
      };
    }
  );
  const execute = vi
    .fn<AdminManagedAction["execute"]>()
    .mockResolvedValue({ message: "Saved." });
  const input: AdminActionInput = {
    defaultValues: defaults,
    ...(scoped ? { readValues: project } : {}),
    errors: () => ({ name: "Name rejected", notes: "Notes rejected" }),
    fields: [
      {
        disabled: ({ record }) =>
          record !== undefined && !readDocumentMetadata(record).editable,
        key: "name",
        label: "Name",
      },
      { key: "notes", label: "Notes" },
      { key: "password", label: "Password", type: "password" },
    ],
  };
  const entity = defineAdminEntity({
    actions: [
      {
        id: "revise",
        isAvailable: () => {
          state.checkAvailability?.();
          return state.available;
        },
        label: () => "Revise documents",
        operation: { execute, input },
        target: "selection",
      },
    ],
    adapter: {
      get: (id) => {
        state.reads += 1;
        return Promise.resolve(state.rows.find((row) => row.id === id) ?? null);
      },
      list: (query) => {
        state.reads += 1;
        return state.error
          ? Promise.reject(new Error("Private read diagnostic"))
          : Promise.resolve({
              items: state.rows.slice(
                (query.page - 1) * query.pageSize,
                query.page * query.pageSize
              ),
              total: state.rows.length,
            });
      },
    },
    key: "documents",
    label: "Documents",
    parseValues: (values: unknown) => values,
    reference: (row: DocumentRecord) => ({ id: row.id, label: row.id }),
    singularLabel: "Document",
  });
  const app = createAdminApplication({
    Root,
    entities: [entity],
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  apps.push(app);
  await act(async () => {
    await app.router.load();
    render(<AdminApplicationProvider application={app} />);
  });
  await waitFor(() =>
    expect(app.store.get(app.session.snapshotAtom).status).toBe("ready")
  );
  return { app, defaults, execute, input, project, state };
};
const open = async (ids = ["first"]) => {
  const command = commands?.forRecords(ids)[0];
  if (!command) {
    throw new Error("Expected actual explicit command");
  }
  await act(async () => {
    await command.execute();
  });
  return screen.findByRole("dialog");
};
const submit = async () => {
  await userEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Revise documents",
    })
  );
};
const cancel = async (name = "Cancel") => {
  await userEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name })
  );
};
describe("record-scoped managed inputs", () => {
  beforeEach(() => {
    commands = null;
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
    vi.unstubAllGlobals();
  });

  it("initializes from frozen bounded target data once, without reads or sensitive prefill", async () => {
    const { app, defaults, project, state } = await setup();
    const dialog = await open();
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("value", "Alpha");
    expect(within(dialog).getByLabelText("Password")).toHaveProperty(
      "value",
      ""
    );
    const context = project.mock.calls[0]?.[0];
    expect({
      frozen: [
        Object.isFrozen(context),
        Object.isFrozen(context?.records),
        Object.isFrozen(context?.record),
      ],
      ids: context?.records.map((record) => record.id),
      record: context?.record,
    }).toStrictEqual({
      frozen: [true, true, true],
      ids: ["first"],
      record: state.rows[0],
    });
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "Notes" }),
      "draft"
    );
    expect({
      defaults: defaults.mock.calls.length,
      projections: project.mock.calls.length,
      reads: state.reads,
    }).toStrictEqual({ defaults: 1, projections: 1, reads: 1 });
    expect(
      app.store.get(app.session.snapshotAtom).items[0]?.data
    ).not.toHaveProperty("notes");
  });

  it("control: supports existing static managed input values", async () => {
    const { input, project } = await setup("/documents", false);
    input.defaultValues = { name: "Literal default" };
    const dialog = await open();
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("value", "Literal default");
    expect(project).not.toHaveBeenCalled();
  });

  it("leaves static defaults unchanged rather than implicitly copying record fields", async () => {
    const { defaults, project } = await setup("/documents", false);
    const dialog = await open();
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("value", "Static");
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "Notes" }),
      "draft"
    );
    expect(defaults).toHaveBeenCalledOnce();
    expect(project).not.toHaveBeenCalled();
  });

  it("uses the captured record for conditional fields and mapped-error focus", async () => {
    const { execute } = await setup();
    execute.mockRejectedValueOnce(new Error("Private error"));
    const dialog = await open(["second"]);
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("disabled", true);
    await submit();
    await within(dialog).findByText("Notes rejected");
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(dialog).getByRole("textbox", { name: "Notes" })
      )
    );
    expect(within(dialog).queryByText("Private error")).toBeNull();
  });

  it("keeps drafts and their origin stable across same-key refresh, then captures fresh on reopen", async () => {
    const { app, project, state, execute } = await setup();
    const dialog = await open();
    await userEvent.clear(
      within(dialog).getByRole("textbox", { name: "Name" })
    );
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "Name" }),
      "Draft"
    );
    state.rows[0] = {
      id: "first",
      metadata: { editable: false, name: "Updated", revision: 3 },
    };
    await act(async () => {
      await app.session.refresh();
    });
    expect(within(dialog).getByRole("textbox", { name: "Name" })).toMatchObject(
      { disabled: false, value: "Draft" }
    );
    await submit();
    expect({
      origin: execute.mock.calls[0]?.[2].initialRecords?.[0]?.data,
      values: execute.mock.calls[0]?.[1],
    }).toMatchObject({
      origin: { metadata: { revision: 1 } },
      values: { name: "Draft" },
    });
    expect(project).toHaveBeenCalledOnce();
    await cancel("Done");
    const fresh = await open();
    expect(within(fresh).getByRole("textbox", { name: "Name" })).toMatchObject({
      disabled: true,
      value: "Updated",
    });
    expect(project).toHaveBeenCalledTimes(2);
  });

  it("starts a distinct form lifetime on batched close/reopen for another record", async () => {
    const { project, execute } = await setup();
    const dialog = await open();
    const oldForm = dialog.querySelector("form");
    if (!oldForm) {
      throw new Error("Expected managed form");
    }
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "Notes" }),
      "Old draft"
    );
    const next = commands?.forRecords(["second"])[0];
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
      await next?.execute();
    });
    const fresh = screen.getByRole("dialog");
    expect(within(fresh).getByRole("textbox", { name: "Name" })).toHaveProperty(
      "value",
      "Beta"
    );
    expect(
      within(fresh).getByRole("textbox", { name: "Notes" })
    ).toHaveProperty("value", "");
    fireEvent.submit(oldForm);
    expect(execute).not.toHaveBeenCalled();
    expect(project).toHaveBeenCalledTimes(2);
  });

  it("preserves target order and filters original envelopes to the failed retry subset", async () => {
    const { app, project, execute } = await setup();
    act(() =>
      app.store.set(adminSelectionAtom, {
        entity: "documents",
        ids: ["second"],
      })
    );
    execute.mockResolvedValueOnce({
      failedIds: ["first"],
      message: "One failed",
    });
    const dialog = await open(["second", "first"]);
    expect(project.mock.calls[0]?.[0].record).toBeUndefined();
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("value", "Alpha, Beta");
    await submit();
    await within(dialog).findByText("One failed");
    await submit();
    expect(
      execute.mock.calls.map((call) =>
        call[2].initialRecords?.map((record) => record.id)
      )
    ).toStrictEqual([["first", "second"], ["first"]]);
    expect(project).toHaveBeenCalledOnce();
    expect(app.store.get(adminSelectionAtom)?.ids).toStrictEqual(["second"]);
  });

  it("preserves projection/draft through read failure and recovery without replaying a committed write", async () => {
    const { app, state, project, execute } = await setup();
    execute.mockImplementationOnce(() => {
      state.error = true;
      return Promise.resolve({ message: "Committed." });
    });
    const dialog = await open();
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "Notes" }),
      "Keep draft"
    );
    await submit();
    await within(dialog).findByText("Committed.");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Retry loading records" })
    );
    await waitFor(() => expect(state.reads).toBe(3));
    state.error = false;
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Retry loading records" })
    );
    await waitFor(() =>
      expect(app.store.get(app.session.snapshotAtom).status).toBe("ready")
    );
    expect(
      within(dialog).getByRole("textbox", { name: "Notes" })
    ).toHaveProperty("value", "Keep draft");
    expect(execute).toHaveBeenCalledOnce();
    expect(project).toHaveBeenCalledOnce();
  });

  it("blocks writes after target removal or availability loss, without reseeding a draft", async () => {
    const { app, state, execute, project } = await setup();
    await open();
    state.rows = state.rows.filter((row) => row.id !== "first");
    await act(async () => {
      await app.session.refresh();
    });
    const button = screen.queryByRole("button", { name: "Revise documents" });
    if (button) {
      await userEvent.click(button);
    }
    expect(execute).not.toHaveBeenCalled();
    expect(project).toHaveBeenCalledOnce();
  });

  it("captures replacement principal data on reconnect and rejects the abandoned submit", async () => {
    const { app, state, execute, project } = await setup();
    const dialog = await open();
    const oldForm = dialog.querySelector("form");
    if (!oldForm) {
      throw new Error("Expected managed form");
    }
    await userEvent.type(
      within(dialog).getByRole("textbox", { name: "Notes" }),
      "Prior principal draft"
    );
    await act(async () => {
      app.pause();
      state.rows[0] = {
        id: "first",
        metadata: {
          editable: true,
          name: "Replacement principal",
          revision: 4,
        },
      };
      app.connect();
      await app.router.invalidate();
    });
    const fresh = await open();
    expect(within(fresh).getByRole("textbox", { name: "Name" })).toHaveProperty(
      "value",
      "Replacement principal"
    );
    expect(
      within(fresh).getByRole("textbox", { name: "Notes" })
    ).toHaveProperty("value", "");
    fireEvent.submit(oldForm);
    expect(execute).not.toHaveBeenCalled();
    expect(project).toHaveBeenCalledTimes(2);
  });

  it.each(["throw", "async", "nested", "nonfinite"] as const)(
    "fails closed on %s initialization without leaking diagnostics",
    async (mode) => {
      const { input, execute } = await setup();
      Object.defineProperty(input, "readValues", {
        value: () => {
          switch (mode) {
            case "throw": {
              throw new Error("Private initializer diagnostic");
            }
            case "async": {
              return Promise.reject(
                new Error("Private async initializer diagnostic")
              );
            }
            case "nested": {
              return { name: { unexpected: "Not a flat value" } };
            }
            case "nonfinite": {
              return { name: Number.NaN };
            }
            default: {
              throw new Error("Unknown fixture mode");
            }
          }
        },
      });
      const dialog = await open();
      await within(dialog).findByText("Command failed. Try again.");
      expect(
        within(dialog).queryByText("Private initializer diagnostic")
      ).toBeNull();
      expect(
        within(dialog).getByRole("button", { name: "Revise documents" })
      ).toHaveProperty("disabled", true);
      const form = dialog.querySelector("form");
      if (!form) {
        throw new Error("Expected managed form");
      }
      await act(async () => {
        fireEvent.submit(form);
        await Promise.resolve();
      });
      expect(execute).not.toHaveBeenCalled();
      await cancel();
    }
  );

  it("lets domain execution reject a changed revision using the captured origin", async () => {
    const { app, state, execute } = await setup();
    const backendWrite = vi.fn<() => void>();
    execute.mockImplementation((scope, _values, request) => {
      const origin = readDocumentMetadata(request.initialRecords?.[0]?.data);
      const current = readDocumentMetadata(
        scope.store.get(scope.session.snapshotAtom).items[0]?.data
      );
      if (origin.revision !== current.revision) {
        return Promise.reject(new Error("Revision changed"));
      }
      backendWrite();
      return Promise.resolve({});
    });
    const dialog = await open();
    state.rows[0] = {
      id: "first",
      metadata: { editable: true, name: "New revision", revision: 3 },
    };
    await act(async () => {
      await app.session.refresh();
    });
    await submit();
    await within(dialog).findByText("Name rejected");
    expect(backendWrite).not.toHaveBeenCalled();
    expect(state.reads).toBe(2);
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("value", "Alpha");
  });

  it("preserves a request opened by final availability validation", async () => {
    const { state, execute, project } = await setup();
    const replacement = commands?.forRecords(["second"])[0];
    if (!replacement) {
      throw new Error("Expected replacement command");
    }
    const pending: Promise<unknown>[] = [];
    state.initialize = () => {
      state.initialize = null;
      state.checkAvailability = () => {
        state.checkAvailability = null;
        pending.push(Promise.resolve(replacement.execute()));
      };
    };
    const dialog = await open();
    await Promise.all(pending);
    expect(
      within(dialog).getByRole("textbox", { name: "Name" })
    ).toHaveProperty("value", "Beta");
    await submit();
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect({
      ids: execute.mock.calls[0]?.[0].ids,
      origins: execute.mock.calls[0]?.[2].initialRecords?.map(
        (record) => record.id
      ),
      projections: project.mock.calls.length,
      reads: state.reads,
    }).toStrictEqual({
      ids: ["second"],
      origins: ["second"],
      projections: 2,
      reads: 2,
    });
  });

  it("does not publish a request if projection revokes action availability", async () => {
    const { state, execute, project } = await setup();
    state.initialize = () => {
      state.available = false;
    };
    const command = commands?.forRecords(["first"])[0];
    await act(async () => {
      await command?.execute();
    });
    expect(project).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });

  it("does not publish a request if initialization synchronously revokes authority", async () => {
    const { app, state, execute, project } = await setup();
    state.initialize = () => app.pause();
    const command = commands?.forRecords(["first"])[0];
    await act(async () => {
      await command?.execute();
    });
    expect(project).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });

  it.each(["external-close", "pause", "dispose", "query", "route"] as const)(
    "fences pending work and stale forms after %s",
    async (stop) => {
      const { app, execute, project } = await setup();
      const completion = Promise.withResolvers<{ message: string }>();
      execute.mockReturnValueOnce(completion.promise);
      const dialog = await open();
      const form = dialog.querySelector("form");
      if (!form) {
        throw new Error("Expected managed form");
      }
      await submit();
      await waitFor(() => expect(execute).toHaveBeenCalledOnce());
      const signal = execute.mock.calls[0]?.[2].signal;
      await act(async () => {
        if (stop === "external-close") {
          app.store.set(adminActionRequestAtom, null);
        } else if (stop === "query") {
          await app.router.navigate({
            search: { page: 2, pageSize: 1 },
            to: "/documents",
          });
        } else if (stop === "route") {
          await app.router.navigate({ to: "/documents/first" });
        } else {
          app[stop]();
        }
        completion.resolve({ message: "Old completion" });
        await Promise.resolve();
      });
      expect(signal?.aborted).toBeTruthy();
      fireEvent.submit(form);
      expect(execute).toHaveBeenCalledOnce();
      expect(project).toHaveBeenCalledOnce();
      expect(screen.queryByText("Old completion")).toBeNull();
    }
  );
});
