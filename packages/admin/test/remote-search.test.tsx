import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { atom } from "jotai";
import type { PrimitiveAtom } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AdminCommandPalette } from "../src/admin-command-palette.js";
import { defineAdminEntity } from "../src/admin-data-adapter.js";
import { AdminEntityNavigation } from "../src/admin-entity-navigation.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";
import type {
  AdminSearchSource,
  AdminSearchResult,
} from "../src/admin-remote-search.js";

const Root = () => (
  <>
    <AdminEntityNavigation />
    <AdminCommandPalette />
    <Outlet />
  </>
);
const apps: AdminApplication[] = [];
const search = vi.fn<AdminSearchSource["search"]>();
const selected = vi.fn<() => void>();
const setup = async (
  sources: readonly AdminSearchSource[] = [
    { id: "directory", label: "Directory", search },
  ],
  discovery?: { visible: PrimitiveAtom<boolean>; path: string }
) => {
  const app = createAdminApplication({
    Root,
    entities: [
      defineAdminEntity({
        adapter: { list: () => Promise.resolve({ items: [], total: 0 }) },
        ...(discovery ? { discoverable: discovery.visible } : {}),
        key: "documents",
        label: "Documents",
        parseValues: (value: unknown) => value,
        reference: (record: { id: string; label: string }) => record,
        singularLabel: "Document",
      }),
    ],
    history: createMemoryHistory({
      initialEntries: [discovery?.path ?? "/documents"],
    }),
    searchSources: sources,
  });
  apps.push(app);
  await app.router.load();
  render(<AdminApplicationProvider application={app} />);
  await userEvent.click(
    await screen.findByRole("button", { name: "Command palette" })
  );
  return app;
};
const result = (id = "remote"): AdminSearchResult => ({
  execute: selected,
  id,
  label: "Unloaded record",
});
const query = (value: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: "Search commands" }), {
    target: { value },
  });
describe("connected remote command search", () => {
  beforeEach(() => {
    search.mockResolvedValue([result()]);
    vi.spyOn(window, "scrollTo").mockReturnValue();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn<() => void>();
        unobserve = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
      }
    );
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: () => {},
    });
  });
  afterEach(() => {
    cleanup();
    for (const app of apps.splice(0)) {
      app.dispose();
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    search.mockReset();
    selected.mockReset();
  });

  it("withdraws sidebar, palette and entity search together", async () => {
    const visible = atom(true);
    const app = await setup(
      [{ entityKey: "documents", id: "directory", label: "Directory", search }],
      { path: "/", visible }
    );
    screen.getByText("Documents", { selector: "a" });
    screen.getByRole("option", { name: /list documents/iu });
    query("remote");
    const option = await screen.findByRole("option", {
      name: "Unloaded record",
    });
    const signal = search.mock.calls[0]?.[0].signal;
    act(() => app.store.set(visible, false));
    expect(signal?.aborted).toBeTruthy();
    expect(option.isConnected).toBeFalsy();
    expect(screen.queryByText("Documents", { selector: "a" })).toBeNull();
    query("");
    expect(
      screen.queryByRole("option", { name: /list documents/iu })
    ).toBeNull();
  });

  it("ignores a late withdrawn result without interrupting global search", async () => {
    const visible = atom(true);
    const late = Promise.withResolvers<readonly AdminSearchResult[]>();
    const scoped = vi.fn<AdminSearchSource["search"]>(() => late.promise);
    const app = await setup(
      [
        {
          entityKey: "documents",
          id: "scoped",
          label: "Scoped",
          search: scoped,
        },
        { id: "global", label: "Global", search },
      ],
      { path: "/", visible }
    );
    query("remote");
    await screen.findByRole("option", { name: "Unloaded record" });
    await waitFor(() => expect(scoped).toHaveBeenCalledOnce());
    const globalSignal = search.mock.calls[0]?.[0].signal;
    await act(async () => {
      app.store.set(visible, false);
      late.resolve([{ ...result(), label: "Withdrawn result" }]);
      await late.promise;
    });
    expect(scoped.mock.calls[0]?.[0].signal.aborted).toBeTruthy();
    expect(globalSignal?.aborted).toBeFalsy();
    expect(
      screen.queryByRole("option", { name: "Withdrawn result" })
    ).toBeNull();
    expect(search).toHaveBeenCalledOnce();
  });

  it("uses discovery for the landing route without gating direct routes", async () => {
    const visible = atom(false);
    const app = await setup([], { path: "/", visible });
    expect(app.router.state.location.pathname).toBe("/");
    await userEvent.keyboard("{Escape}");
    await act(() => app.router.navigate({ to: "/documents" }));
    expect(app.router.state.location.pathname).toBe("/documents");
    expect(app.store.get(app.session.snapshotAtom).entity).toBe("documents");
    act(() => app.store.set(visible, true));
    expect(screen.getByRole("link", { name: "Documents" })).toBeDefined();
    await act(() => app.router.navigate({ to: "/" }));
    expect(app.router.state.location.pathname).toBe("/documents");
  });

  it("does not preload, debounces query changes and keeps server-ranked results", async () => {
    await setup();
    expect(search).not.toHaveBeenCalled();
    query("a");
    query("ab");
    query("different match");
    const option = await screen.findByRole("option", {
      name: "Unloaded record",
    });
    expect(search).toHaveBeenCalledOnce();
    expect(search.mock.calls[0]?.[0]).toMatchObject({
      limit: 20,
      locale: "en",
      query: "different match",
    });
    await userEvent.click(option);
    await waitFor(() => expect(selected).toHaveBeenCalledOnce());
  });

  it("aborts superseded queries and ignores non-cooperative late responses", async () => {
    const first = Promise.withResolvers<readonly AdminSearchResult[]>();
    search.mockReturnValueOnce(first.promise);
    await setup();
    query("first");
    await waitFor(() => expect(search).toHaveBeenCalledOnce());
    const signal = search.mock.calls[0]?.[0].signal;
    query("second");
    expect(signal?.aborted).toBeTruthy();
    await screen.findByRole("option", { name: "Unloaded record" });
    await act(async () => {
      first.resolve([{ ...result("late"), label: "Stale result" }]);
      await first.promise;
    });
    expect(screen.queryByText("Stale result")).toBeNull();
  });

  it("does not revive completed results when returning to a previous query", async () => {
    const replacement = Promise.withResolvers<readonly AdminSearchResult[]>();
    search.mockResolvedValueOnce([{ ...result(), label: "Old alpha" }]);
    search.mockReturnValueOnce(replacement.promise);
    await setup();
    query("alpha");
    await screen.findByRole("option", { name: "Old alpha" });
    query("beta");
    query("alpha");
    expect(screen.queryByRole("option", { name: "Old alpha" })).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(selected).not.toHaveBeenCalled();
    await waitFor(() => expect(search).toHaveBeenCalledTimes(2));
    await act(async () => {
      replacement.resolve([{ ...result(), label: "Fresh alpha" }]);
      await replacement.promise;
    });
    await screen.findByRole("option", { name: "Fresh alpha" });
  });

  it("retries only the failed source without exposing raw errors", async () => {
    search.mockRejectedValueOnce(new Error("private transport failure"));
    const other = vi
      .fn<AdminSearchSource["search"]>()
      .mockResolvedValue([{ ...result("other"), label: "Other result" }]);
    await setup([
      { id: "directory", label: "Directory", search },
      { id: "archive", label: "Archive", search: other },
    ]);
    query("entry");
    const retry = await screen.findByRole("button", {
      name: "Retry Directory",
    });
    const list = screen.getByRole("listbox");
    expect(
      [retry, screen.getByRole("alert")].some((node) => list.contains(node))
    ).toBeFalsy();
    await screen.findByRole("option", { name: "Other result" });
    const user = userEvent.setup();
    await user.tab();
    await user.tab();
    await user.keyboard("{Enter}");
    const input = screen.getByRole("combobox", { name: "Search commands" });
    expect(document.activeElement).toBe(input);
    await screen.findByRole("option", { name: "Unloaded record" });
    expect(document.activeElement).toBe(input);
    expect([
      search.mock.calls.length,
      other.mock.calls.length,
      selected.mock.calls.length,
    ]).toStrictEqual([2, 1, 0]);
    expect(screen.queryByText("private transport failure")).toBeNull();
  });

  it("aborts and removes remote results on route changes and pause", async () => {
    const app = await setup();
    query("entry");
    await screen.findByRole("option", { name: "Unloaded record" });
    const signal = search.mock.calls[0]?.[0].signal;
    await act(async () => {
      await app.router.navigate({ search: { view: "other" }, to: "/" });
    });
    expect(signal?.aborted).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Command palette" })
    );
    query("entry");
    await screen.findByRole("option", { name: "Unloaded record" });
    const next = search.mock.calls.at(-1)?.[0].signal;
    act(() => app.pause());
    expect(next?.aborted).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(selected).not.toHaveBeenCalled();
  });

  it("treats duplicate or oversized provider results as retryable errors", async () => {
    search.mockResolvedValueOnce([result(), result()]);
    await setup();
    query("entry");
    await screen.findByRole("button", { name: "Retry Directory" });
    expect(
      screen.queryByRole("option", { name: "Unloaded record" })
    ).toBeNull();
  });
});
