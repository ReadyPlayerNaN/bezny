import { setTimeout as delay } from "node:timers/promises";

import { createMemoryHistory } from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type {
  AdminStalenessCheck,
  AdminSubscriptionObserver,
} from "../src/admin-data-adapter.js";
import {
  AdminApplicationProvider,
  createAdminApplication,
} from "../src/admin-entity-routing.js";

interface RecordData {
  id: string;
  label: string;
}
const applications: ReturnType<typeof createAdminApplication>[] = [];
const flush = async () => {
  await act(async () => {
    await delay(0);
  });
};
const statusTexts = () =>
  screen.getAllByRole("status").map((status) => status.textContent);
const fixture = (options: { check?: AdminStalenessCheck } = {}) => {
  const record = { id: "1", label: "Original record" };
  let observer: AdminSubscriptionObserver | undefined;
  const list = vi.fn<() => Promise<{ items: RecordData[]; total: number }>>(
    () => Promise.resolve({ items: [record], total: 4 })
  );
  const entity = defineAdminEntity({
    adapter: {
      ...(options.check ? { check: options.check } : {}),
      get: () => Promise.resolve(record),
      list,
      subscribe: (nextObserver) => {
        observer = nextObserver;
        return () => {
          /* The test drives the observer directly. */
        };
      },
    },
    key: "examples",
    label: "Examples",
    parseValues: String,
    reference: (value: RecordData) => value,
    singularLabel: "Example",
  });
  const application = createAdminApplication({
    entities: [entity],
    history: createMemoryHistory({ initialEntries: ["/examples"] }),
  });
  applications.push(application);
  const mount = () => {
    render(<AdminApplicationProvider application={application} />);
  };
  return {
    application,
    list,
    mount,
    notify: () => {
      const active = observer;
      if (!active) {
        throw new Error("Expected an active stream");
      }
      act(() => active.onChange());
    },
    record,
  };
};
const region = () => {
  const boundary = document.querySelector<HTMLElement>(
    "section[class*='reloadBoundary']"
  );
  if (!boundary) {
    throw new Error("Missing reload boundary");
  }
  return boundary;
};
const refreshButton = () =>
  screen.getByRole("button", { name: "Refresh records" });

describe("loading state presentations", () => {
  afterEach(() => {
    cleanup();
    for (const application of applications.splice(0)) {
      application.dispose();
    }
  });

  it("presents initial loading with inert skeletons and one announcement", async () => {
    const gate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    const { list, mount, record } = fixture();
    list.mockReturnValue(gate.promise);
    await mount();
    expect(statusTexts()).toContain("Loading records…");
    expect(document.querySelector('[aria-hidden="true"][inert]')).toBeTruthy();
    await act(async () => {
      gate.resolve({ items: [record], total: 1 });
      await flush();
    });
    await screen.findByRole("link", { name: "Original record" });
    expect(statusTexts()).not.toContain("Loading records…");
  });

  it("presents realtime re-reads as a background reload with a readable region", async () => {
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { list, mount, notify, record } = fixture();
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [record], total: 1 })
        : reloadGate.promise;
    });
    await mount();
    await flush();
    notify();
    await flush();
    const activeRegion = region();
    expect([
      activeRegion.getAttribute("aria-busy"),
      Boolean(activeRegion.querySelector('[class*="strip"]')),
      refreshButton().getAttribute("aria-busy"),
      Boolean(screen.queryByRole("link", { name: "Original record" })),
    ]).toStrictEqual(["true", true, null, true]);
    expect(statusTexts()).toContain("Refreshing records…");
    await act(async () => {
      reloadGate.resolve({
        items: [{ id: "1", label: "Fresh record" }],
        total: 1,
      });
      await flush();
    });
    await screen.findByRole("link", { name: "Fresh record" });
    expect([
      activeRegion.getAttribute("aria-busy"),
      Boolean(activeRegion.querySelector('[class*="strip"]')),
    ]).toStrictEqual([null, false]);
  });

  it("presents operator-initiated refreshes as a veil over the region", async () => {
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { list, mount, record } = fixture();
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [record], total: 1 })
        : reloadGate.promise;
    });
    await mount();
    await screen.findByRole("link", { name: "Original record" });
    await screen.findByRole("link", { name: "Original record" });
    fireEvent.click(refreshButton());
    const activeRegion = region();
    expect([
      activeRegion.getAttribute("aria-busy"),
      Boolean(activeRegion.querySelector('[class*="veil"]')),
      Boolean(activeRegion.querySelector('[class*="spinner"]')),
      refreshButton().getAttribute("aria-busy"),
    ]).toStrictEqual(["true", true, true, "true"]);
    expect(statusTexts()).toContain("Refreshing records…");
    await act(async () => {
      reloadGate.resolve({ items: [record], total: 1 });
      await flush();
    });
    await act(async () => {
      await delay(700);
    });
    expect([
      activeRegion.getAttribute("aria-busy"),
      activeRegion.querySelector('[class*="veil"]'),
      refreshButton().getAttribute("aria-busy"),
    ]).toStrictEqual([null, null, null]);
  });

  it("presents staleness checks as a quiet dot without announcements", async () => {
    const probeGate = Promise.withResolvers<boolean>();
    const { list, mount, notify } = fixture({
      check: () => probeGate.promise,
    });
    await mount();
    await screen.findByRole("link", { name: "Original record" });
    notify();
    await flush();
    const activeRegion = region();
    expect(
      activeRegion.querySelector('[class*="stalenessCheckCorner"]')
    ).toBeTruthy();
    expect(activeRegion.getAttribute("aria-busy")).toBeNull();
    expect(statusTexts()).not.toContain("Refreshing records…");
    await act(async () => {
      probeGate.resolve(false);
      await flush();
    });
    expect(
      activeRegion.querySelector('[class*="stalenessCheckCorner"]')
    ).toBeNull();
    expect(list).toHaveBeenCalledOnce();
  });

  it("escalates a stale check into the background reload presentation", async () => {
    const probeGate = Promise.withResolvers<boolean>();
    const reloadGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { list, mount, notify, record } = fixture({
      check: () => probeGate.promise,
    });
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [record], total: 1 })
        : reloadGate.promise;
    });
    await mount();
    await screen.findByRole("link", { name: "Original record" });
    notify();
    await flush();
    expect(
      region().querySelector('[class*="stalenessCheckCorner"]')
    ).toBeTruthy();
    await act(async () => {
      probeGate.resolve(true);
      await flush();
    });
    expect(
      region().querySelector('[class*="stalenessCheckCorner"]')
    ).toBeNull();
    expect(region().getAttribute("aria-busy")).toBe("true");
    expect(region().querySelector('[class*="strip"]')).toBeTruthy();
    await act(async () => {
      reloadGate.resolve({
        items: [{ id: "1", label: "Fresh record" }],
        total: 1,
      });
      await flush();
    });
    await screen.findByRole("link", { name: "Fresh record" });
    expect(region().getAttribute("aria-busy")).toBeNull();
  });

  it("veils the retained records region during explicit page navigation", async () => {
    const pageGate = Promise.withResolvers<{
      items: RecordData[];
      total: number;
    }>();
    let reads = 0;
    const { list, mount, record } = fixture();
    list.mockImplementation(() => {
      reads += 1;
      return reads === 1
        ? Promise.resolve({ items: [record], total: 30 })
        : pageGate.promise;
    });
    await mount();
    await screen.findByRole("link", { name: "Original record" });
    fireEvent.click(screen.getByRole("link", { name: "Page 2" }));
    await flush();
    expect(statusTexts()).toContain("Loading page 2…");
    const records = document.querySelector("[data-admin-collection-records]");
    expect(records?.getAttribute("inert")).toBeDefined();
    await act(async () => {
      pageGate.resolve({
        items: [{ id: "2", label: "Second page record" }],
        total: 30,
      });
      await flush();
    });
    await screen.findByRole("link", { name: "Second page record" });
    expect(records?.getAttribute("inert")).toBeNull();
    expect(statusTexts()).not.toContain("Loading page 2…");
  });
});
