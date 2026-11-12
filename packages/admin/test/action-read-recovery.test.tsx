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
import { atom } from "jotai";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { adminActionRequestAtom } from "../src/admin-action-request.js";
import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type { AdminSubscriptionObserver } from "../src/admin-data-adapter.js";
import { adminDataReadStatus } from "../src/admin-data-session.js";
import { useAdminEntityCommands } from "../src/admin-entity-commands.js";
import { adminSelectionAtom } from "../src/admin-entity-model.js";
import type { AdminManagedAction } from "../src/admin-entity-model.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";

let commands: ReturnType<typeof useAdminEntityCommands> | null = null;
const apps: AdminApplication[] = [];
const Root = () => {
  const catalog = useAdminEntityCommands();
  useEffect(() => {
    commands = catalog;
  });
  return <Outlet />;
};
const setup = async (auto = false, authoritative = false) => {
  const state = {
    available: true,
    error: false,
    gate: null as Promise<null> | null,
    ids: ["first", "second", "other"],
    observers: [] as AdminSubscriptionObserver[],
    reads: 0,
    signals: [] as AbortSignal[],
  };
  const execute = vi.fn<AdminManagedAction["execute"]>().mockResolvedValue({});
  const enabled = atom(true);
  const entity = defineAdminEntity({
    actions: [
      {
        enabled,
        id: "pause",
        isAvailable: () => state.available,
        label: () => "Pause queues",
        operation: {
          execute,
          ...(auto
            ? {}
            : {
                confirm: () => "Pause the captured members?",
                input: {
                  fields: [{ key: "reason", label: "Reason", required: true }],
                },
              }),
        },
        target: "selection",
      },
    ],
    adapter: {
      ...(authoritative
        ? {
            subscribe: (observer: AdminSubscriptionObserver) => {
              state.observers.push(observer);
              return () => {};
            },
          }
        : {}),
      list: async (_query, { signal }) => {
        state.reads += 1;
        state.signals.push(signal);
        if (state.gate) {
          await state.gate;
        }
        if (state.error) {
          throw new Error("Private transport error");
        }
        return {
          items: state.ids.map((id) => ({ id, label: id })),
          total: state.ids.length,
        };
      },
    },
    key: "queues",
    label: "Queues",
    parseValues: (value: unknown) => value,
    reference: (row: { id: string; label: string }) => row,
    singularLabel: "Queue",
  });
  const app = createAdminApplication({
    Root,
    entities: [entity, { ...entity, key: "others" }],
    history: createMemoryHistory({ initialEntries: ["/queues"] }),
  });
  apps.push(app);
  await app.router.load();
  render(<AdminApplicationProvider application={app} />);
  await screen.findByText("first");
  act(() =>
    app.store.set(adminSelectionAtom, { entity: "queues", ids: ["other"] })
  );
  return { app, enabled, execute, state };
};
const open = async (source: "explicit" | "selection" = "explicit") => {
  const command =
    source === "selection"
      ? commands?.selectionCommands[0]
      : commands?.forRecords(["first", "second"])[0];
  if (!command) {
    throw new Error("Missing explicit action");
  }
  await act(async () => {
    await command.execute();
  });
  const dialog = await screen.findByRole("dialog");
  const reason = within(dialog).queryByRole("textbox", { name: "Reason" });
  if (reason) {
    await userEvent.type(reason, "Keep this draft");
  }
  return dialog;
};
const confirm = async () => {
  await userEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Pause queues",
    })
  );
};
const submitRetainedForm = async () => {
  const form = screen.getByRole("dialog").querySelector("form");
  if (!form) {
    throw new Error("Missing managed form");
  }
  await act(() => {
    fireEvent.submit(form);
  });
};
const retry = async () => {
  await userEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Retry loading records",
    })
  );
};
const failAfterPartial = async (
  source: Awaited<ReturnType<typeof setup>>,
  target: "explicit" | "selection" = "explicit"
) => {
  source.execute.mockImplementationOnce(() => {
    source.state.error = true;
    return Promise.resolve({
      failedIds: ["second"],
      message: "Only second failed",
    });
  });
  const dialog = await open(target);
  await confirm();
  await within(dialog).findByText("Only second failed");
  return dialog;
};

describe("managed-action read recovery", () => {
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
    for (const app of apps.splice(0)) {
      app.dispose();
    }
    commands = null;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("preserves the mounted draft and fences forced submission after idle authoritative stream failure", async () => {
    const source = await setup(false, true);
    const dialog = await open();
    act(() =>
      source.state.observers[0]?.onError(new Error("Private source error"), {
        dataUnavailable: true,
      })
    );
    const form = dialog.querySelector("form");
    if (!form) {
      throw new Error("Missing native managed form");
    }
    await act(async () => {
      fireEvent.submit(form);
      await Promise.resolve();
    });
    expect({
      diagnostic: within(dialog).queryByText("Private source error"),
      disabled: within(dialog)
        .getByRole("button", { name: "Pause queues" })
        .hasAttribute("disabled"),
      draft: within(dialog).getByRole<HTMLInputElement>("textbox", {
        name: "Reason",
      }).value,
      reads: source.state.reads,
      writes: source.execute.mock.calls.length,
    }).toStrictEqual({
      diagnostic: null,
      disabled: true,
      draft: "Keep this draft",
      reads: 1,
      writes: 0,
    });
    await retry();
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Pause queues" })
      ).toHaveProperty("disabled", false)
    );
    expect({
      reads: source.state.reads,
      subscriptions: source.state.observers.length,
      writes: source.execute.mock.calls.length,
    }).toStrictEqual({ reads: 2, subscriptions: 2, writes: 0 });
  });

  it.each([
    { failedIds: ["second"], message: "Only second failed" },
    { failedIds: [], message: "Everything committed" },
  ])(
    "preserves $message through authoritative failure without post-write reconnect or replay",
    async (result) => {
      const source = await setup(false, true);
      source.execute.mockImplementationOnce(() => {
        source.state.observers[0]?.onError(new Error("Private source error"), {
          dataUnavailable: true,
        });
        return Promise.resolve(result);
      });
      const dialog = await open();
      await confirm();
      await within(dialog).findByText(result.message);
      expect({
        reads: source.state.reads,
        subscriptions: source.state.observers.length,
        writes: source.execute.mock.calls.length,
      }).toStrictEqual({ reads: 1, subscriptions: 1, writes: 1 });
      await retry();
      await waitFor(() =>
        expect(
          source.app.store.get(source.app.session.snapshotAtom).status
        ).toBe("ready")
      );
      expect({
        draft: within(dialog).getByRole<HTMLInputElement>("textbox", {
          name: "Reason",
        }).value,
        writes: source.execute.mock.calls.length,
      }).toStrictEqual({ draft: "Keep this draft", writes: 1 });
      if (result.failedIds.length) {
        source.execute.mockResolvedValueOnce({ message: "Second committed" });
        await confirm();
        await within(dialog).findByText("Second committed");
      }
      expect({
        selection: source.app.store.get(adminSelectionAtom)?.ids,
        submit: within(dialog).queryByRole("button", { name: "Pause queues" }),
        targets: source.execute.mock.calls.map(([scope]) => scope.ids),
      }).toStrictEqual({
        selection: ["other"],
        submit: null,
        targets: result.failedIds.length
          ? [["first", "second"], ["second"]]
          : [["first", "second"]],
      });
    }
  );

  it("retains the draft and failed IDs independently of selection after read recovery", async () => {
    const source = await setup();
    const dialog = await failAfterPartial(source);
    expect(
      within(dialog).getByRole("button", { name: "Pause queues" })
    ).toHaveProperty("disabled", true);
    source.state.error = false;
    await retry();
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Pause queues" })
      ).toHaveProperty("disabled", false)
    );
    expect({
      draft: within(dialog).getByRole<HTMLInputElement>("textbox", {
        name: "Reason",
      }).value,
      focus: document.activeElement,
    }).toStrictEqual({
      draft: "Keep this draft",
      focus: within(dialog).getByRole("button", { name: "Pause queues" }),
    });
    await confirm();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect({
      calls: source.execute.mock.calls.map(([scope, values]) => ({
        ids: scope.ids,
        values,
      })),
      selected: source.app.store.get(adminSelectionAtom)?.ids,
    }).toStrictEqual({
      calls: [
        { ids: ["first", "second"], values: { reason: "Keep this draft" } },
        { ids: ["second"], values: { reason: "Keep this draft" } },
      ],
      selected: ["other"],
    });
  });

  it("keeps repeated read failures safe, focused and retryable without additional writes", async () => {
    const source = await setup();
    const dialog = await failAfterPartial(source);
    expect(within(dialog).queryByText("Private transport error")).toBeNull();
    await retry();
    await waitFor(() => expect(source.state.reads).toBe(3));
    expect({
      draft: within(dialog).getByRole<HTMLInputElement>("textbox", {
        name: "Reason",
      }).value,
      focus: document.activeElement,
      status: adminDataReadStatus(
        source.app.store.get(source.app.session.snapshotAtom)
      ),
      writes: source.execute.mock.calls.length,
    }).toStrictEqual({
      draft: "Keep this draft",
      focus: within(dialog).getByRole("button", {
        name: "Retry loading records",
      }),
      status: "error",
      writes: 1,
    });
  });

  it("blocks native form submission without closing while the active read is failed", async () => {
    const source = await setup();
    const dialog = await open();
    source.state.error = true;
    await act(async () => {
      await source.app.session.refresh();
    });
    const form = dialog.querySelector("form");
    if (!form) {
      throw new Error("Missing managed form");
    }
    await act(async () => {
      fireEvent.submit(form);
      await Promise.resolve();
    });
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(source.execute).not.toHaveBeenCalled();
    expect(
      within(dialog).getByRole("button", { name: "Pause queues" })
    ).toHaveProperty("disabled", true);
  });

  it("blocks mutation during an in-flight read retry, then restores the existing draft", async () => {
    const source = await setup();
    const dialog = await failAfterPartial(source);
    const gate = Promise.withResolvers<null>();
    source.state.gate = gate.promise;
    source.state.error = false;
    await retry();
    expect({
      retry: within(dialog).getByRole<HTMLButtonElement>("button", {
        name: "Retry loading records",
      }).disabled,
      submit: within(dialog).getByRole<HTMLButtonElement>("button", {
        name: "Pause queues",
      }).disabled,
    }).toStrictEqual({ retry: true, submit: true });
    const form = dialog.querySelector("form");
    if (!form) {
      throw new Error("Missing managed form");
    }
    await act(async () => {
      fireEvent.submit(form);
      await Promise.resolve();
    });
    expect(source.execute).toHaveBeenCalledOnce();
    await act(async () => {
      gate.resolve(null);
      await gate.promise;
    });
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Pause queues" })
      ).toHaveProperty("disabled", false)
    );
    expect(
      within(dialog).getByRole("textbox", { name: "Reason" })
    ).toHaveProperty("value", "Keep this draft");
    await confirm();
    await waitFor(() => expect(source.execute).toHaveBeenCalledTimes(2));
  });

  it.each([{}, { message: "All paused" }])(
    "preserves full success %j without re-executing the operation",
    async (result) => {
      const source = await setup();
      source.execute.mockImplementationOnce(() => {
        source.state.error = true;
        return Promise.resolve(result);
      });
      const dialog = await open();
      await confirm();
      await within(dialog).findByRole("button", {
        name: "Retry loading records",
      });
      expect(
        within(dialog).queryByRole("button", { name: "Pause queues" })
      ).toBeNull();
      const form = dialog.querySelector("form");
      if (!form) {
        throw new Error("Missing managed form");
      }
      source.state.error = false;
      await retry();
      await waitFor(() =>
        expect(
          within(dialog).queryByRole("button", {
            name: "Retry loading records",
          })
        ).toBeNull()
      );
      expect(document.activeElement).toBe(
        within(dialog).getByRole("button", { name: "Cancel" })
      );
      await act(async () => {
        fireEvent.submit(form);
        await Promise.resolve();
      });
      expect(source.execute).toHaveBeenCalledOnce();
    }
  );

  it.each(["missing", "disabled", "unavailable"] as const)(
    "revalidates %s targets after recovery",
    async (mode) => {
      const source = await setup();
      const dialog = await failAfterPartial(source);
      source.state.error = false;
      if (mode === "missing") {
        source.state.ids = ["first", "other"];
      }
      if (mode === "disabled") {
        act(() => source.app.store.set(source.enabled, false));
      }
      if (mode === "unavailable") {
        source.state.available = false;
      }
      await retry();
      await waitFor(() =>
        expect(document.activeElement).toBe(
          within(dialog).getByRole("button", { name: "Cancel" })
        )
      );
      expect(
        within(dialog).getByRole("button", { name: "Pause queues" })
      ).toHaveProperty("disabled", true);
      await submitRetainedForm();
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(source.execute).toHaveBeenCalledOnce();
    }
  );

  it.each(["external-close", "navigate", "pause", "dispose"] as const)(
    "fences late recovery after %s",
    async (mode) => {
      const source = await setup();
      await failAfterPartial(source);
      const gate = Promise.withResolvers<null>();
      source.state.gate = gate.promise;
      source.state.error = false;
      await retry();
      const signal = source.state.signals.at(-1);
      if (mode === "external-close") {
        act(() => source.app.store.set(adminActionRequestAtom, null));
      }
      if (mode === "pause") {
        act(() => source.app.pause());
      }
      if (mode === "dispose") {
        act(() => source.app.dispose());
      }
      if (mode === "navigate") {
        source.state.gate = null;
        await act(async () => {
          await source.app.router.navigate({
            params: { entity: "others" },
            to: "/$entity",
          });
        });
      }
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(signal?.aborted).toBe(mode !== "external-close");
      await act(async () => {
        gate.resolve(null);
        await gate.promise;
      });
      expect({
        dialog: screen.queryByRole("dialog"),
        writes: source.execute.mock.calls.length,
      }).toStrictEqual({ dialog: null, writes: 1 });
    }
  );

  it.each([false, true])(
    "preserves normal selection authority after recovery (selection changed: %s)",
    async (changed) => {
      const source = await setup();
      act(() =>
        source.app.store.set(adminSelectionAtom, {
          entity: "queues",
          ids: ["first", "second"],
        })
      );
      const dialog = await failAfterPartial(source, "selection");
      expect(source.app.store.get(adminSelectionAtom)?.ids).toStrictEqual([
        "second",
      ]);
      if (changed) {
        act(() =>
          source.app.store.set(adminSelectionAtom, {
            entity: "queues",
            ids: ["first"],
          })
        );
      }
      source.state.error = false;
      await retry();
      await waitFor(() =>
        expect(
          within(dialog).getByRole("button", { name: "Pause queues" })
        ).toHaveProperty("disabled", changed)
      );
      await submitRetainedForm();
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(
        source.execute.mock.calls.map(([scope]) => scope.ids)
      ).toStrictEqual(
        changed ? [["first", "second"]] : [["first", "second"], ["second"]]
      );
      expect(source.app.store.get(adminSelectionAtom)?.ids).toStrictEqual(
        changed ? ["first"] : ["second"]
      );
    }
  );

  it("does not auto-run an immediate action again when recovery completes", async () => {
    const source = await setup(true);
    source.execute.mockImplementationOnce(() => {
      source.state.error = true;
      return Promise.resolve({
        failedIds: ["second"],
        message: "Only second failed",
      });
    });
    const dialog = await open();
    await within(dialog).findByText("Only second failed");
    source.state.error = false;
    await retry();
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Pause queues" })
      ).toHaveProperty("disabled", false)
    );
    expect(source.execute).toHaveBeenCalledOnce();
    await confirm();
    await waitFor(() => expect(source.execute).toHaveBeenCalledTimes(2));
    expect(source.execute.mock.calls[1]?.[0].ids).toStrictEqual(["second"]);
  });
});
