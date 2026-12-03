import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type { AdminMutationRequest } from "../src/admin-data-adapter.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";

const applications: AdminApplication[] = [];
const parseValues = (value: unknown) => {
  if (
    !value ||
    typeof value !== "object" ||
    !("title" in value) ||
    typeof value.title !== "string"
  ) {
    throw new Error("Invalid title");
  }
  return { title: value.title };
};
const mount = async (raw = false) => {
  const state = {
    failReads: false,
    record: { id: "1", title: "Stored title" },
    rejectWrite: false,
    returnRecord: false,
    waitForWrite: false,
  };
  const pending = Promise.withResolvers<boolean>();
  const get = vi.fn<() => Promise<typeof state.record>>(() =>
    state.failReads
      ? Promise.reject(new Error("Private read diagnostic"))
      : Promise.resolve({ ...state.record })
  );
  const update = vi.fn<
    (
      id: string,
      values: { title: string },
      request: AdminMutationRequest
    ) => Promise<typeof state.record | undefined>
  >(
    async (
      _id: string,
      values: { title: string },
      _request: AdminMutationRequest
    ) => {
      if (state.waitForWrite) {
        await pending.promise;
      }
      if (state.rejectWrite) {
        throw new Error("Write rejected");
      }
      state.record = { id: "1", title: `${values.title} (server)` };
      if (state.returnRecord) {
        return { ...state.record };
      }
    }
  );
  const entity = defineAdminEntity({
    adapter: {
      create: (values) => {
        state.record = { id: "2", title: values.title };
        return Promise.resolve({ ...state.record });
      },
      get,
      list: () => Promise.resolve({ items: [{ ...state.record }], total: 1 }),
      update,
    },
    form: { fields: [{ key: "title", label: "Title", required: true }] },
    key: "documents",
    label: "Documents",
    parseValues,
    reference: (record: typeof state.record) => ({
      id: record.id,
      label: record.title,
    }),
    singularLabel: "Document",
  });
  if (raw) {
    entity.adapter.update = async (id, values, request): Promise<undefined> => {
      await update(id, parseValues(values), request);
    };
  }
  const application = createAdminApplication({
    Root: Outlet,
    entities: [entity],
    history: createMemoryHistory({ initialEntries: ["/documents/1/edit"] }),
  });
  applications.push(application);
  await act(async () => {
    await application.router.load();
    render(<AdminApplicationProvider application={application} />);
  });
  const input = await screen.findByRole("textbox", { name: "Title" });
  const form = input.closest("form");
  if (!form) {
    throw new Error("Expected native default form");
  }
  fireEvent.change(input, { target: { value: "Edited title" } });
  return { application, entity, form, get, pending, state, update };
};
describe("acknowledged updates", () => {
  afterEach(() => {
    cleanup();
    for (const application of applications.splice(0)) {
      application.dispose();
    }
  });

  it.each([false, true])(
    "refreshes an acknowledged update without inventing a record (raw=%s)",
    async (raw) => {
      const fixture = await mount(raw);
      const initial = { version: 7 };
      let result: unknown;
      await act(async () => {
        result = await fixture.application.session.update(
          "documents",
          "1",
          { title: "Canonical" },
          initial
        );
      });
      expect(result).toBeUndefined();
      expect(fixture.get).toHaveBeenCalledTimes(2);
      expect(fixture.update.mock.calls[0]).toStrictEqual([
        "1",
        { title: "Canonical" },
        { initialRecord: initial, signal: expect.any(AbortSignal) },
      ]);
      expect(
        fixture.application.store.get(fixture.application.session.snapshotAtom)
          .items[0]?.data
      ).toStrictEqual({ id: "1", title: "Canonical (server)" });
    }
  );

  it("preserves the existing record-returning update result", async () => {
    const fixture = await mount();
    fixture.state.returnRecord = true;
    let result: unknown;
    await act(async () => {
      result = await fixture.application.session.update("documents", "1", {
        title: "Canonical",
      });
    });
    expect(result).toStrictEqual({
      data: { id: "1", title: "Canonical (server)" },
      id: "1",
      label: "Canonical (server)",
    });
    expect(fixture.update).toHaveBeenCalledOnce();
  });

  it("still uses the actual created identity rather than an update target fallback", async () => {
    const fixture = await mount();
    await act(async () => {
      await fixture.application.router.navigate({ to: "/documents/create" });
    });
    fireEvent.change(await screen.findByRole("textbox", { name: "Title" }), {
      target: { value: "Created title" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(fixture.application.router.state.location.pathname).toBe(
        "/documents/2"
      )
    );
    await expect(
      screen.findByRole("heading", { name: "Created title" })
    ).resolves.toBeTruthy();
    expect(fixture.update).not.toHaveBeenCalled();
  });

  it("navigates the native update form to the actual acknowledged target", async () => {
    const fixture = await mount();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(fixture.application.router.state.location.pathname).toBe(
        "/documents/1"
      )
    );
    await expect(
      screen.findByRole("heading", { name: "Edited title (server)" })
    ).resolves.toBeTruthy();
    expect(fixture.update).toHaveBeenCalledOnce();
  });

  it("recovers failed post-commit reads without resubmitting the native form", async () => {
    const fixture = await mount();
    fixture.state.failReads = true;
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByRole("button", { name: "Retry loading records" });
    await act(() => {
      fireEvent.submit(fixture.form);
    });
    const reads = fixture.get.mock.calls.length;
    fireEvent.click(
      screen.getByRole("button", { name: "Retry loading records" })
    );
    await waitFor(() =>
      expect(fixture.get.mock.calls.length).toBeGreaterThan(reads)
    );
    expect(
      fixture.application.store.get(fixture.application.session.snapshotAtom)
        .items
    ).toStrictEqual([]);
    fixture.state.failReads = false;
    fireEvent.click(
      await screen.findByRole("button", { name: "Retry loading records" })
    );
    await waitFor(() =>
      expect(
        fixture.application.store.get(fixture.application.session.snapshotAtom)
          .status
      ).toBe("ready")
    );
    expect(fixture.update).toHaveBeenCalledOnce();
    expect(
      fixture.application.store.get(fixture.application.session.snapshotAtom)
        .items[0]?.data
    ).toStrictEqual({ id: "1", title: "Edited title (server)" });
  });

  it("allows retry when the backend genuinely rejected the write", async () => {
    const fixture = await mount();
    fixture.state.rejectWrite = true;
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Could not save. Check the values and try again.");
    fixture.state.rejectWrite = false;
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(fixture.application.router.state.location.pathname).toBe(
        "/documents/1"
      )
    );
    expect(fixture.update).toHaveBeenCalledTimes(2);
  });

  it.each(["pause", "dispose"] as const)(
    "fences acknowledged late completion after %s",
    async (transition) => {
      const fixture = await mount();
      fixture.state.waitForWrite = true;
      const outcome = fixture.application.session.update("documents", "1", {
        title: "Late",
      });
      await waitFor(() => expect(fixture.update).toHaveBeenCalledOnce());
      await act(async () => {
        fixture.application.session[transition]();
        fixture.pending.resolve(true);
        await expect(outcome).rejects.toBeInstanceOf(DOMException);
      });
      expect(
        fixture.application.store.get(fixture.application.session.snapshotAtom)
          .items
      ).toStrictEqual([]);
      expect(fixture.application.session.diagnostics().pendingRequests).toBe(0);
      expect(fixture.get).toHaveBeenCalledOnce();
    }
  );

  it("fences an acknowledged form across host auth pause and same-route reconnect", async () => {
    const fixture = await mount();
    fixture.state.waitForWrite = true;
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fixture.update).toHaveBeenCalledOnce());
    await act(async () => {
      fixture.application.pause();
      fixture.state.record = { id: "1", title: "New principal view" };
      fixture.application.connect();
      await fixture.application.router.invalidate();
    });
    await screen.findByDisplayValue("New principal view");
    expect(fixture.update.mock.calls[0]?.[2].signal.aborted).toBeTruthy();
    const reads = fixture.get.mock.calls.length;
    await act(async () => {
      fixture.pending.resolve(true);
      await fixture.pending.promise;
      fireEvent.submit(fixture.form);
    });
    expect({
      path: fixture.application.router.state.location.pathname,
      pending: fixture.application.session.diagnostics().pendingRequests,
      reads: fixture.get.mock.calls.length,
      record: fixture.application.store.get(
        fixture.application.session.snapshotAtom
      ).items[0]?.data,
      writes: fixture.update.mock.calls.length,
    }).toStrictEqual({
      path: "/documents/1/edit",
      pending: 0,
      reads,
      record: { id: "1", title: "New principal view" },
      writes: 1,
    });
  });

  it("does not navigate back after the operator leaves a pending update", async () => {
    const fixture = await mount();
    fixture.state.waitForWrite = true;
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fixture.update).toHaveBeenCalledOnce());
    await act(async () => {
      await fixture.application.router.navigate({ to: "/documents" });
      fixture.pending.resolve(true);
    });
    await waitFor(() =>
      expect(fixture.application.session.diagnostics().pendingRequests).toBe(0)
    );
    expect(fixture.application.router.state.location.pathname).toBe(
      "/documents"
    );
    expect(screen.queryByRole("textbox", { name: "Title" })).toBeNull();
  });
});
