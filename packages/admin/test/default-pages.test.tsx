import { createMemoryHistory, Outlet } from "@tanstack/react-router";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defineAdminEntity } from "../src/admin-data-adapter.js";
import type {
  AdminDataAdapter,
  AdminListResult,
} from "../src/admin-data-adapter.js";
import type { AdminEntityField } from "../src/admin-entity-fields.js";
import type { AdminEntityAction } from "../src/admin-entity-model.js";
import {
  adminSelectionAtom,
  adminPageCommandsAtom,
  createAdminEntityRegistry,
} from "../src/admin-entity-model.js";
import {
  createAdminApplication,
  AdminApplicationProvider,
} from "../src/admin-entity-routing.js";
import type { AdminApplication } from "../src/admin-entity-routing.js";
import { AdminHeader } from "../src/admin-header.js";

interface Article {
  id: string;
  title: string;
  body: string;
  published: boolean;
  priority: number;
  status: string;
}
type Values = Omit<Article, "id">;
const applications: AdminApplication[] = [];
const Root = () => (
  <>
    <AdminHeader
      title="Test administration"
      commandPalette={{ shortcut: false }}
    />
    <main>
      <Outlet />
    </main>
  </>
);
const NotFound = () => <h1>Unavailable</h1>;
const parseValues = (values: unknown): Values => {
  if (
    !values ||
    typeof values !== "object" ||
    !("title" in values) ||
    typeof values.title !== "string" ||
    !("body" in values) ||
    typeof values.body !== "string" ||
    !("published" in values) ||
    typeof values.published !== "boolean" ||
    !("priority" in values) ||
    typeof values.priority !== "number" ||
    !("status" in values) ||
    typeof values.status !== "string"
  ) {
    throw new Error(`Invalid article: ${JSON.stringify(values)}`);
  }
  return {
    body: values.body,
    priority: values.priority,
    published: values.published,
    status: values.status,
    title: values.title,
  };
};
const fixture = (
  path = "/articles",
  overrides: Partial<AdminDataAdapter<Article, Values>> = {},
  deriveValues?: AdminEntityField["deriveValues"],
  actions?: readonly AdminEntityAction[]
) => {
  let records: Article[] = [
    {
      body: "First body",
      id: "1",
      priority: 1,
      published: false,
      status: "draft",
      title: "First",
    },
    {
      body: "Second body",
      id: "2",
      priority: 2,
      published: true,
      status: "live",
      title: "Second",
    },
  ];
  const adapter: AdminDataAdapter<Article, Values> = {
    create: vi.fn<NonNullable<AdminDataAdapter<Article, Values>["create"]>>(
      (values) => {
        const record = { ...values, id: "3" };
        records.push(record);
        return Promise.resolve(record);
      }
    ),
    get: (id) =>
      Promise.resolve(records.find((record) => record.id === id) ?? null),
    list: vi.fn<AdminDataAdapter<Article, Values>["list"]>((query) => {
      const filtered = records.filter(
        (record) =>
          (!query.filters.search ||
            record.title.includes(query.filters.search)) &&
          (!query.filters.status || record.status === query.filters.status)
      );
      return Promise.resolve({
        items: filtered.slice(
          (query.page - 1) * query.pageSize,
          query.page * query.pageSize
        ),
        total: filtered.length,
      });
    }),
    remove: vi.fn<NonNullable<AdminDataAdapter<Article, Values>["remove"]>>(
      (ids) => {
        const targets = new Set(ids);
        records = records.filter((record) => !targets.has(record.id));
        return Promise.resolve();
      }
    ),
    update: vi.fn<NonNullable<AdminDataAdapter<Article, Values>["update"]>>(
      (id, values) => {
        const record = { ...values, id };
        records = records.map((item) => (item.id === id ? record : item));
        return Promise.resolve(record);
      }
    ),
    ...overrides,
  };
  const entity = defineAdminEntity({
    ...(actions ? { actions } : {}),
    adapter,
    columns: [
      { key: "body", label: "Body", render: (data) => parseValues(data).body },
      {
        key: "status",
        label: "Status",
        render: (data) => parseValues(data).status,
      },
    ],
    filters: [
      { key: "search", label: "Search" },
      {
        key: "status",
        label: "Publication",
        options: [
          { label: "Draft", value: "draft" },
          { label: "Live", value: "live" },
        ],
      },
    ],
    form: {
      defaultValues: { priority: 1, status: "draft" },
      fields: [
        { key: "title", label: "Title", required: true },
        { key: "body", label: "Body", type: "textarea" },
        { key: "published", label: "Published", type: "checkbox" },
        { key: "priority", label: "Priority", max: 5, min: 1, type: "number" },
        {
          ...(deriveValues ? { deriveValues } : {}),
          key: "status",
          label: "Status",
          options: [
            { label: "Draft", value: "draft" },
            { label: "Live", value: "live" },
          ],
          type: "select",
        },
      ],
    },
    key: "articles",
    label: "Articles",
    pageSize: 1,
    parseValues,
    reference: (record) => ({ id: record.id, label: record.title }),
    singularLabel: "Article",
  });
  const app = createAdminApplication({
    NotFound,
    Root,
    entities: [entity],
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  applications.push(app);
  return { adapter, app, entity };
};
const mount = async (app: AdminApplication) => {
  await act(async () => {
    await app.router.load();
  });
  render(<AdminApplicationProvider application={app} />);
};

describe("registration-driven default pages", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn<() => void>();
        unobserve = vi.fn<() => void>();
        disconnect = vi.fn<() => void>();
      }
    );
    // jsdom lacks the layout/pointer APIs used by Radix controls.
    Object.defineProperties(Element.prototype, {
      hasPointerCapture: { configurable: true, value: () => false },
      releasePointerCapture: {
        configurable: true,
        value: () => {
          // No pointer capture in jsdom.
        },
      },
      scrollIntoView: {
        configurable: true,
        value: () => {
          /* No layout in jsdom. */
        },
      },
      setPointerCapture: {
        configurable: true,
        value: () => {
          /* No pointer capture in jsdom. */
        },
      },
    });
    vi.spyOn(window, "scrollTo").mockReturnValue();
  });
  afterEach(() => {
    cleanup();
    for (const app of applications.splice(0)) {
      app.dispose();
    }
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders registered metadata as compact semantic label/value pairs", async () => {
    const { app } = fixture();
    await mount(app);
    const row = screen.getByRole("group", { name: "Item 1" });
    expect(
      [...row.querySelectorAll("dt, dd")].map((element) => element.textContent)
    ).toStrictEqual(["Body:", "First body", "Status:", "draft"]);
    expect(row.querySelector("dl")?.className).toContain("recordSummary");
    expect(within(row).getByRole("link", { name: "First" })).toBeTruthy();
  });

  it("collapses detail commands into one end-aligned Actions menu in the heading", async () => {
    const { app } = fixture("/articles/1");
    await mount(app);
    const user = userEvent.setup();
    const trigger = screen.getByRole("button", { name: "Actions" });
    const headingRow = screen.getByRole("heading", {
      name: "First",
    }).parentElement;
    expect(
      headingRow?.querySelector("[data-admin-page-actions]")?.contains(trigger)
    ).toBeTruthy();
    expect({
      delete: screen.queryByRole("button", { name: "Delete First" }),
      edit: screen.queryByRole("button", { name: "Edit First" }),
      expanded: trigger.getAttribute("aria-expanded"),
      menu: screen.queryByRole("menu"),
    }).toStrictEqual({
      delete: null,
      edit: null,
      expanded: "false",
      menu: null,
    });
    await user.click(trigger);
    const menu = await screen.findByRole("menu", { name: "Actions" });
    expect(menu.dataset.align).toBe("end");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent)
    ).toStrictEqual(["List articles", "Edit", "Delete"]);
    expect(
      within(menu).getByRole("menuitem", { name: "Delete" }).dataset.tone
    ).toBe("critical");
  });

  it.each([
    { labels: ["View", "Edit", "Delete"], language: "en" },
    { labels: ["Zobrazit", "Upravit", "Smazat"], language: "cs" },
    { labels: ["عرض", "تعديل", "حذف"], language: "ar" },
  ])(
    "uses concise localized record menu labels in $language",
    async ({ language, labels }) => {
      const { app } = fixture();
      await app.i18n.changeLanguage(language);
      await mount(app);
      const user = userEvent.setup();
      await user.pointer({
        keys: "[MouseRight]",
        target: screen.getByText("First"),
      });
      const menu = await screen.findByRole("menu");
      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.textContent)
      ).toStrictEqual(labels);
    }
  );

  it("supports keyboard opening, navigation, dismissal and activation of detail actions", async () => {
    const { app } = fixture("/articles/1");
    await mount(app);
    const user = userEvent.setup();
    const trigger = screen.getByRole("button", { name: "Actions" });
    trigger.focus();
    await user.keyboard("{Enter}");
    await screen.findByRole("menu", { name: "Actions" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(screen.queryByRole("menu")).toBeNull();
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const list = await screen.findByRole("menuitem", { name: "List articles" });
    await waitFor(() => expect(document.activeElement).toBe(list));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Edit" })
    );
    await user.keyboard("{Enter}");
    await expect(screen.findByDisplayValue("First")).resolves.toBeTruthy();
  });

  it("navigates back to the collection from the detail Actions menu", async () => {
    const { app } = fixture("/articles/1");
    await mount(app);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "List articles" })
    );
    await expect(
      screen.findByRole("heading", { name: "Articles" })
    ).resolves.toBeTruthy();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("hands detail deletion focus to confirmation and returns it to Actions on cancel", async () => {
    const { app, adapter } = fixture("/articles/1");
    await mount(app);
    const user = userEvent.setup();
    const trigger = screen.getByRole("button", { name: "Actions" });
    await user.click(trigger);
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Cancel" })
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(adapter.remove).not.toHaveBeenCalled();
  });

  it("keeps available custom commands in the detail menu and reports execution errors after closing", async () => {
    const execute = vi
      .fn<() => Promise<void>>()
      .mockRejectedValue(new Error("offline"));
    const unavailable = vi.fn<() => void>();
    const { app } = fixture("/articles/1", {}, undefined, [
      {
        execute,
        id: "publish",
        label: () => "Publish First",
        menuLabel: () => "Publish",
        target: "record",
      },
      {
        execute: unavailable,
        id: "hidden",
        isAvailable: () => false,
        label: () => "Hidden",
        target: "record",
      },
    ]);
    await mount(app);
    const user = userEvent.setup();
    const trigger = screen.getByRole("button", { name: "Actions" });
    await user.click(trigger);
    expect(screen.queryByRole("menuitem", { name: "Hidden" })).toBeNull();
    await user.click(await screen.findByRole("menuitem", { name: "Publish" }));
    await expect(screen.findByRole("alert")).resolves.toBeTruthy();
    expect(screen.queryByRole("menu")).toBeNull();
    expect([
      execute.mock.calls.length,
      unavailable.mock.calls.length,
    ]).toStrictEqual([1, 0]);
    expect(document.activeElement).toBe(trigger);
  });

  it("derives listing, filters, pagination and empty states without screen components", async () => {
    const { app, adapter } = fixture();
    await mount(app);
    await expect(screen.findByText("First")).resolves.toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Next page" }));
    await expect(screen.findByText("Second")).resolves.toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Search: All" }));
    await user.type(screen.getByRole("textbox", { name: "Search" }), "Missing");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await expect(screen.findByText("No records found.")).resolves.toBeTruthy();
    expect(adapter.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ filters: { search: "Missing" }, page: 1 }),
      expect.anything()
    );
  });

  it("uses labeled icon buttons for previous and next with keyboard navigation and boundary states", async () => {
    const { app } = fixture();
    await mount(app);
    const user = userEvent.setup();
    const previous = screen.getByRole("button", { name: "Previous page" });
    const next = screen.getByRole("button", { name: "Next page" });
    expect(
      [previous, next].map((button) => ({
        disabled: button.hasAttribute("disabled"),
        icon: button.querySelector("svg") !== null,
        text: button.textContent,
      }))
    ).toStrictEqual([
      { disabled: true, icon: true, text: "" },
      { disabled: false, icon: true, text: "" },
    ]);
    next.focus();
    await user.keyboard("{Enter}");
    await expect(screen.findByText("Second")).resolves.toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Next page" }).hasAttribute("disabled")
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Previous page" }));
    await expect(screen.findByText("First")).resolves.toBeTruthy();
  });

  it("places one integrated pagination control below the list with page buttons and page size", async () => {
    const { app, adapter } = fixture();
    await mount(app);
    const user = userEvent.setup();
    const row = screen.getByRole("group", { name: "Item 1" });
    const paging = screen.getByRole("navigation", { name: "Pagination" });
    expect(row.compareDocumentPosition(paging)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(paging.querySelector("form")).toBeNull();
    await user.click(within(paging).getByRole("link", { name: "Page 2" }));
    await expect(screen.findByText("Second")).resolves.toBeTruthy();
    await user.click(
      within(paging).getByRole("combobox", { name: "Records per page" })
    );
    await user.click(await screen.findByRole("option", { name: "10" }));
    await waitFor(() =>
      expect(adapter.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, pageSize: 10 }),
        expect.anything()
      )
    );
    expect(
      within(paging)
        .getByRole("link", { name: "Page 1" })
        .getAttribute("aria-current")
    ).toBe("page");
  });

  it("uses the shared choice filter's keyboard behavior and restores trigger focus", async () => {
    const { app } = fixture();
    await mount(app);
    const user = userEvent.setup();
    const trigger = screen.getByRole("button", { name: "Publication: All" });
    await user.click(trigger);
    screen.getByRole("radio", { name: "All" }).focus();
    await user.keyboard("{ArrowDown>}");
    await expect(
      screen.findByRole("button", { name: "Publication: Draft" })
    ).resolves.toBeTruthy();
    await user.keyboard("{/ArrowDown}");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(app.store.get(app.session.snapshotAtom).query.filters).toStrictEqual(
      { status: "draft" }
    );
  });

  it("creates registered RHF fields, validates and focuses invalid fields", async () => {
    const { app, adapter } = fixture("/articles/create");
    await mount(app);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await expect(
      screen.findByText("This field is required.")
    ).resolves.toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("textbox", { name: /Title/u })
    );
    expect(adapter.create).not.toHaveBeenCalled();
    await user.type(
      screen.getByRole("textbox", { name: /Title/u }),
      "New article"
    );
    await user.type(screen.getByRole("textbox", { name: "Body" }), "New body");
    await user.click(screen.getByRole("checkbox", { name: "Published" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    await expect(
      screen.findByRole("heading", { name: "New article" })
    ).resolves.toBeTruthy();
    expect(adapter.create).toHaveBeenCalledWith(
      {
        body: "New body",
        priority: 1,
        published: true,
        status: "draft",
        title: "New article",
      },
      expect.anything()
    );
  });

  it("loads and updates registered fields and supports keyboard-operated choices", async () => {
    const { app, adapter } = fixture("/articles/1/edit");
    await mount(app);
    const user = userEvent.setup();
    await expect(screen.findByDisplayValue("First")).resolves.toBeTruthy();
    const title = screen.getByRole("textbox", { name: /Title/u });
    await user.clear(title);
    await user.type(title, "Updated article");
    screen.getByRole("combobox", { name: "Status" }).focus();
    await user.keyboard("{ArrowDown}");
    const statusFilter = await screen.findByRole("combobox", {
      name: "Filter options",
    });
    await user.type(statusFilter, "Live");
    await user.keyboard("{ArrowDown}{Enter}");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await expect(
      screen.findByRole("heading", { name: "Updated article" })
    ).resolves.toBeTruthy();
    expect(adapter.update).toHaveBeenCalledWith(
      "1",
      expect.objectContaining({ status: "live", title: "Updated article" }),
      expect.anything()
    );
  });

  it("preserves selection and returns focus when deletion is cancelled", async () => {
    const { app, adapter } = fixture();
    await mount(app);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "Select First" })
    );
    const trigger = screen.getByRole("button", { name: "Selection actions" });
    trigger.focus();
    await user.keyboard("{Enter}");
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete selected (1)" })
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(document.activeElement).toBe(
      within(dialog).getByRole("button", { name: "Cancel" })
    );
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(adapter.remove).not.toHaveBeenCalled();
    expect(app.store.get(adminSelectionAtom)?.ids).toStrictEqual(["1"]);
    expect(document.activeElement).toBe(trigger);
  });

  it("describes the full bulk count and bounds the name preview", async () => {
    const items = Array.from(
      { length: 7 },
      (_, index) =>
        ({
          body: "Body",
          id: String(index + 1),
          priority: index + 1,
          published: false,
          status: "draft",
          title: `Preview record ${index + 1}`,
        }) satisfies Article
    );
    const { app, adapter } = fixture("/articles?pageSize=10", {
      list: ({ pageSize }) =>
        Promise.resolve({
          items: items.slice(0, pageSize),
          total: items.length,
        }),
    });
    await mount(app);
    await screen.findByRole("checkbox", { name: "Select Preview record 1" });
    act(() =>
      app.store.set(adminSelectionAtom, {
        entity: "articles",
        ids: items.map(({ id }) => id),
      })
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Selection actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete selected (7)" })
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.getAttribute("aria-describedby")).toBe(
      within(dialog).getByText(
        "Selected for deletion: 7. This cannot be undone."
      ).id
    );
    const preview = within(dialog).getByRole("region", {
      name: "Selected records preview",
    });
    expect(preview.textContent).toBe(
      "Preview record 1, Preview record 2, Preview record 3, Preview record 4, Preview record 5, and 2 more"
    );
    expect(adapter.remove).not.toHaveBeenCalled();
  });

  it("disables a deletion confirmation when its captured record disappears", async () => {
    const { app, adapter } = fixture();
    await mount(app);
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Select First" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Selection actions" })
    );
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Delete selected (1)" })
    );
    const dialog = await screen.findByRole("alertdialog");
    vi.spyOn(adapter, "list").mockResolvedValueOnce({ items: [], total: 0 });
    await act(async () => {
      await app.session.refresh();
    });
    expect(
      within(dialog).getByRole("button", { name: "Delete" })
    ).toHaveProperty("disabled", true);
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Delete" })
    );
    expect(adapter.remove).not.toHaveBeenCalled();
  });

  it("announces a pending deletion and offers retry after failure", async () => {
    const pending = Promise.withResolvers<undefined>();
    const { app } = fixture("/articles", { remove: () => pending.promise });
    await mount(app);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "Select First" })
    );
    await user.click(screen.getByRole("button", { name: "Selection actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete selected (1)" })
    );
    const panel = within(await screen.findByRole("alertdialog"));
    const confirm = panel.getByRole("button", { name: "Delete" });
    await user.click(confirm);
    expect(panel.getByRole("status").textContent).toBe("Deleting records…");
    expect(confirm.hasAttribute("disabled")).toBeTruthy();
    pending.reject(new Error("Delete failed"));
    const failure = await panel.findByRole("alert");
    expect(failure.textContent).toBe("Could not delete. Try again.");
    expect(panel.getByRole("status").textContent).toBe("");
    expect(confirm.hasAttribute("disabled")).toBeFalsy();
  });

  it("shows deletion progress and rejects same-turn duplicate confirmation and cancellation", async () => {
    const gate = Promise.withResolvers<null>();
    const remove = vi.fn<
      NonNullable<AdminDataAdapter<Article, Values>["remove"]>
    >(async () => {
      await gate.promise;
    });
    const { app } = fixture(undefined, { remove });
    await mount(app);
    await userEvent.click(
      await screen.findByRole("checkbox", { name: "Select First" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Selection actions" })
    );
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Delete selected (1)" })
    );
    const dialog = await screen.findByRole("alertdialog");
    const button = within(dialog).getByRole("button", { name: "Delete" });
    act(() => {
      fireEvent.click(button);
      fireEvent.click(button);
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    });
    await waitFor(() => expect(remove).toHaveBeenCalledOnce());
    expect({
      busy: button.getAttribute("aria-busy"),
      cancel: within(dialog).getByRole<HTMLButtonElement>("button", {
        name: "Cancel",
      }).disabled,
    }).toStrictEqual({ busy: "true", cancel: true });
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBe(dialog);
    await act(async () => {
      gate.resolve(null);
      await gate.promise;
    });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("deletes selected records through confirmation and refreshes the page", async () => {
    const { app, adapter } = fixture();
    await mount(app);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "Select First" })
    );
    await user.click(screen.getByRole("button", { name: "Selection actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete selected (1)" })
    );
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Delete",
      })
    );
    await expect(screen.findByText("Second")).resolves.toBeTruthy();
    expect(adapter.remove).toHaveBeenCalledWith(["1"], expect.anything());
    expect(app.store.get(adminSelectionAtom)).toBeNull();
  });

  it.each(["/articles", "/articles/1"])(
    "refreshes %s only through the header icon",
    async (path) => {
      const { app, adapter } = fixture(path);
      const reload = vi.spyOn(adapter, path === "/articles" ? "list" : "get");
      await mount(app);
      const button = screen.getByRole("button", { name: "Refresh records" });
      expect(button.nextElementSibling?.nextElementSibling).toBe(
        screen.getByRole("button", { name: "Command palette" })
      );
      expect(
        within(screen.getByRole("main")).queryByRole("button", {
          name: "Refresh records",
        })
      ).toBeNull();
      expect({
        icon: button.querySelector("svg") !== null,
        text: button.textContent,
      }).toStrictEqual({ icon: true, text: "" });
      await userEvent.setup().click(button);
      await waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
    }
  );

  it("omits registered refresh on the create page", async () => {
    const { app } = fixture("/articles/create");
    await mount(app);
    expect(
      screen.queryByRole("button", { name: "Refresh records" })
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Command palette" })
    ).toBeTruthy();
  });

  it("retries failed detail loading from the page as well as the header", async () => {
    const { app, adapter } = fixture("/articles/1");
    vi.spyOn(adapter, "get").mockRejectedValueOnce(new Error("offline"));
    await mount(app);
    await expect(screen.findByRole("alert")).resolves.toBeTruthy();
    const retry = within(screen.getByRole("main")).getByRole("button", {
      name: "Retry loading records",
    });
    expect(
      screen.getAllByRole("button", { name: "Retry loading records" })
    ).toHaveLength(2);
    await userEvent.setup().click(retry);
    const heading = await screen.findByRole("heading", { name: "First" });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(
      screen.getByRole("button", { name: "Refresh records" })
    ).toBeTruthy();
  });

  it("keeps focus in main while retrying and returns it to Retry on failure", async () => {
    const { app, adapter } = fixture("/articles/1");
    const pending = Promise.withResolvers<never>();
    vi.spyOn(adapter, "get")
      .mockRejectedValueOnce(new Error("offline"))
      .mockReturnValueOnce(pending.promise);
    await mount(app);
    const main = screen.getByRole("main");
    const retry = await within(main).findByRole("button", {
      name: "Retry loading records",
    });
    retry.focus();
    const user = userEvent.setup();
    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(main);
    expect(within(main).getByRole("status").textContent).toBe(
      "Loading records…"
    );
    act(() => pending.reject(new Error("still offline")));
    const nextRetry = await within(main).findByRole("button", {
      name: "Retry loading records",
    });
    await waitFor(() => expect(document.activeElement).toBe(nextRetry));
  });

  it("does not focus a different memory-history route after retry is cancelled", async () => {
    const { app, adapter } = fixture("/articles/1");
    const pending = Promise.withResolvers<never>();
    vi.spyOn(adapter, "get")
      .mockRejectedValueOnce(new Error("offline"))
      .mockReturnValueOnce(pending.promise);
    await mount(app);
    const main = screen.getByRole("main");
    const retry = await within(main).findByRole("button", {
      name: "Retry loading records",
    });
    retry.focus();
    await userEvent.setup().keyboard("{Enter}");
    expect(document.activeElement).toBe(main);
    await act(async () => {
      await app.router.navigate({ to: "/articles" });
    });
    await screen.findByRole("heading", { level: 1, name: "Articles" });
    await act(async () => {
      pending.reject(new Error("still offline"));
      const frame = Promise.withResolvers<number>();
      requestAnimationFrame(frame.resolve);
      await frame.promise;
    });
    expect(document.activeElement).toBe(main);
  });

  it("shows retry errors while retaining filter controls", async () => {
    const list = vi
      .fn<AdminDataAdapter<Article, Values>["list"]>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ items: [], total: 0 });
    const { app } = fixture("/articles", { list });
    await mount(app);
    await expect(screen.findByRole("alert")).resolves.toBeTruthy();
    expect(screen.getByRole("button", { name: "Search: All" })).toBeTruthy();
    await userEvent.setup().click(
      within(screen.getByRole("main")).getByRole("button", {
        name: "Retry loading records",
      })
    );
    await expect(screen.findByText("No records found.")).resolves.toBeTruthy();
  });

  it("renders a default loading page while the initial route loader is pending", async () => {
    const gate = Promise.withResolvers<AdminListResult<Article>>();
    const { app } = fixture("/articles", { list: () => gate.promise });
    render(<AdminApplicationProvider application={app} />);
    const loading = await screen.findByLabelText("Loading records…");
    expect(loading.querySelectorAll('[data-variant="heading"]')).toHaveLength(
      3
    );
    expect(loading.querySelector('[aria-hidden="true"][inert]')).toBeTruthy();
    expect(within(loading).queryByRole("link")).toBeNull();
    await act(async () => {
      gate.resolve({ items: [], total: 0 });
      await gate.promise;
    });
    await expect(screen.findByText("No records found.")).resolves.toBeTruthy();
  });

  it("renders loading during refresh and keeps collection controls mounted", async () => {
    const gate = Promise.withResolvers<AdminListResult<Article>>();
    const list = vi
      .fn<AdminDataAdapter<Article, Values>["list"]>()
      .mockResolvedValueOnce({ items: [], total: 0 })
      .mockReturnValueOnce(gate.promise);
    const { app } = fixture("/articles", { list });
    await mount(app);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Refresh records" }));
    await expect(
      screen.findByLabelText("Refreshing records…")
    ).resolves.toBeTruthy();
    expect(screen.getByRole("button", { name: "Search: All" })).toBeTruthy();
    const refresh = screen.getByRole("button", { name: "Refresh records" });
    expect(refresh.getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      gate.resolve({ items: [], total: 0 });
      await gate.promise;
    });
    await expect(screen.findByText("No records found.")).resolves.toBeTruthy();
    await waitFor(() =>
      expect(refresh.getAttribute("aria-disabled")).toBeNull()
    );
  });

  it.each(["button", "palette"] as const)(
    "returns Edit Cancel via %s to the edited record without saving the draft",
    async (entrypoint) => {
      const { app, adapter } = fixture("/articles/2/edit");
      await mount(app);
      const user = userEvent.setup();
      const title = screen.getByRole("textbox", { name: /Title/u });
      await user.clear(title);
      await user.type(title, "Unsaved edit");
      if (entrypoint === "palette") {
        await user.click(
          screen.getByRole("button", { name: "Command palette" })
        );
        await user.click(await screen.findByRole("option", { name: "Cancel" }));
      } else {
        await user.click(screen.getByRole("button", { name: "Cancel" }));
      }
      await waitFor(() =>
        expect(app.router.state.location.pathname).toBe("/articles/2")
      );
      await expect(
        screen.findByRole("heading", { name: "Second" })
      ).resolves.toBeTruthy();
      expect(adapter.create).not.toHaveBeenCalled();
      expect(adapter.update).not.toHaveBeenCalled();
      expect(app.store.get(adminPageCommandsAtom)).toBeNull();
      await act(async () => {
        await app.router.navigate({
          params: { entity: "articles", recordId: "2" },
          to: "/$entity/$recordId/edit",
        });
      });
      await expect(screen.findByDisplayValue("Second")).resolves.toBeTruthy();
    }
  );

  it.each(["button", "palette"] as const)(
    "returns Create Cancel via %s to the collection without creating a record",
    async (entrypoint) => {
      const { app, adapter } = fixture("/articles/create");
      await mount(app);
      const user = userEvent.setup();
      await user.type(
        screen.getByRole("textbox", { name: /Title/u }),
        "Unsaved creation"
      );
      if (entrypoint === "palette") {
        await user.click(
          screen.getByRole("button", { name: "Command palette" })
        );
        await user.click(await screen.findByRole("option", { name: "Cancel" }));
      } else {
        await user.click(screen.getByRole("button", { name: "Cancel" }));
      }
      await expect(
        screen.findByRole("heading", { name: "Articles" })
      ).resolves.toBeTruthy();
      expect(app.router.state.location.pathname).toBe("/articles");
      expect(adapter.create).not.toHaveBeenCalled();
      expect(adapter.update).not.toHaveBeenCalled();
      expect(app.store.get(adminPageCommandsAtom)).toBeNull();
    }
  );

  it("retains form values on mutation failure and exposes real palette Cancel", async () => {
    const create = vi
      .fn<NonNullable<AdminDataAdapter<Article, Values>["create"]>>()
      .mockRejectedValue(new Error("offline"));
    const { app } = fixture("/articles/create", { create });
    await mount(app);
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox", { name: /Title/u }), "Unsaved");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await expect(screen.findByRole("alert")).resolves.toBeTruthy();
    expect(screen.getByDisplayValue("Unsaved")).toBeTruthy();
    const cancel = app.store
      .get(adminPageCommandsAtom)
      ?.commands.find((command) => command.id === "articles.cancel");
    if (!cancel) {
      throw new Error("Missing registered Cancel command");
    }
    await act(async () => {
      await cancel.execute();
    });
    await expect(
      screen.findByRole("heading", { name: "Articles" })
    ).resolves.toBeTruthy();
    expect(app.store.get(adminPageCommandsAtom)).toBeNull();
  });

  it("retains the deletion dialog and selection after a backend failure", async () => {
    const remove = vi
      .fn<NonNullable<AdminDataAdapter<Article, Values>["remove"]>>()
      .mockRejectedValue(new Error("offline"));
    const { app } = fixture("/articles", { remove });
    await mount(app);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("checkbox", { name: "Select First" })
    );
    await user.click(screen.getByRole("button", { name: "Selection actions" }));
    await user.click(
      await screen.findByRole("menuitem", { name: "Delete selected (1)" })
    );
    const dialog = await screen.findByRole("alertdialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await expect(within(dialog).findByRole("alert")).resolves.toBeTruthy();
    expect(app.store.get(adminSelectionAtom)?.ids).toStrictEqual(["1"]);
    expect(
      within(dialog)
        .getByRole("button", { name: "Delete" })
        .hasAttribute("disabled")
    ).toBeFalsy();
  });

  it("derives dependent form values and field palette commands from registration", async () => {
    const derive = vi.fn<NonNullable<AdminEntityField["deriveValues"]>>(
      (values) =>
        Promise.resolve({
          body: `Body ${values.status}`,
          title: `Title ${values.status}`,
        })
    );
    const { app } = fixture("/articles/1/edit", {}, derive);
    await mount(app);
    const user = userEvent.setup();
    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(await screen.findByRole("option", { name: "Live" }));
    await expect(screen.findByDisplayValue("Title live")).resolves.toBeTruthy();
    const command = app.store
      .get(adminPageCommandsAtom)
      ?.commands.find((item) => item.id === "articles.field.status");
    expect(command?.input?.value).toBe("live");
    await act(async () => {
      await command?.input?.execute("draft");
    });
    await expect(
      screen.findByDisplayValue("Title draft")
    ).resolves.toBeTruthy();
    expect(derive).toHaveBeenCalledTimes(2);
  });

  it("uses the package unavailable page without a custom NotFound component", async () => {
    const { app, entity } = fixture();
    app.dispose();
    const defaults = createAdminApplication({
      Root,
      entities: [entity],
      history: createMemoryHistory({ initialEntries: ["/articles/missing"] }),
    });
    applications.push(defaults);
    await mount(defaults);
    await expect(
      screen.findByRole("heading", { name: "Entity unavailable." })
    ).resolves.toBeTruthy();
    const list = screen.getByRole("button", { name: "List articles" });
    list.focus();
    await userEvent.setup().keyboard("{Enter}");
    const heading = await screen.findByRole("heading", {
      level: 1,
      name: "Articles",
    });
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it("preserves registered deletion overrides without duplicate commands", () => {
    const { entity } = fixture();
    const execute = vi.fn<() => void>();
    const actions = [
      {
        execute,
        id: "delete",
        label: () => "Custom deletion",
        target: "record" as const,
      },
      {
        execute,
        id: "delete-selected",
        label: () => "Custom bulk deletion",
        target: "selection" as const,
      },
    ];
    const [resolved] = createAdminEntityRegistry([
      { ...entity, actions },
    ]).entities;
    expect(resolved?.actions).toStrictEqual(actions);
  });

  it("keeps custom screen overrides", async () => {
    const { app, entity } = fixture();
    app.dispose();
    const custom = {
      ...entity,
      screens: { list: () => <h1>Custom list</h1> },
    };
    const customApp = createAdminApplication({
      NotFound,
      Root,
      entities: [custom],
      history: createMemoryHistory({ initialEntries: ["/articles"] }),
    });
    applications.push(customApp);
    await mount(customApp);
    await expect(
      screen.findByRole("heading", { name: "Custom list" })
    ).resolves.toBeTruthy();
  });

  it("does not advertise unavailable mutations and rejects duplicate fields", () => {
    const { entity } = fixture();
    const [readonly] = createAdminEntityRegistry([
      {
        ...entity,
        adapter: { get: entity.adapter.get, list: entity.adapter.list },
      },
    ]).entities;
    expect(readonly?.screens.create).toBeUndefined();
    expect(readonly?.screens.update).toBeUndefined();
    expect(readonly?.actions).toStrictEqual([]);
    expect(() =>
      createAdminEntityRegistry([
        {
          ...entity,
          form: {
            fields: [
              { key: "title", label: "Title" },
              { key: "title", label: "Duplicate" },
            ],
          },
        },
      ])
    ).toThrow("Invalid or duplicate field");
  });
});
