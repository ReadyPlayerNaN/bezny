import "../../base/test/dom-observers.js";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { createRef } from "react";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AdminCommand } from "../src/admin-entity-model.js";
import type { AdminAccountValues } from "../src/admin-header.js";
import {
  AdminHeader,
  AdminAccountMenu,
  AdminCommandPalette,
} from "../src/admin-header.js";
import { createAdminI18n } from "../src/admin-i18n.js";

const mount = (content: ReactNode, language = "en") =>
  render(
    <I18nextProvider i18n={createAdminI18n({ lng: language })}>
      {content}
    </I18nextProvider>
  );
const account = { email: "ada@example.test", name: "Ada Lovelace" };

describe("admin header chrome", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("owns title/tool arrangement and forwards root props without an entity provider for explicit commands", () => {
    const ref = createRef<HTMLDivElement>();
    mount(
      <AdminHeader
        ref={ref}
        className="brand"
        data-testid="chrome"
        title="Research"
        commandPalette={{ commands: [] }}
        account={{ user: account }}
      />
    );
    expect(screen.getByText("Research")).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Command palette" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Account menu" })).toBeDefined();
    expect(ref.current).toBe(screen.getByTestId("chrome"));
    expect(ref.current?.classList.contains("brand")).toBeTruthy();
  });

  it("supports optional tools and omitting the default palette/account", () => {
    mount(
      <AdminHeader
        title="Research"
        commandPalette={false}
        tools={<button type="button">Help</button>}
      />
    );
    expect(
      screen.queryByRole("button", { name: "Command palette" })
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull();
    expect(screen.getByRole("button", { name: "Help" })).toBeDefined();
  });

  it("places a labeled refresh icon immediately before the palette and prevents duplicate execution", async () => {
    const gate = Promise.withResolvers<null>();
    const execute = vi.fn<() => Promise<void>>(async () => {
      await gate.promise;
    });
    const user = userEvent.setup();
    mount(
      <AdminHeader
        title="Research"
        commandPalette={{ commands: [] }}
        refresh={{ execute, id: "refresh", label: "Refresh records" }}
      />
    );
    const button = screen.getByRole("button", { name: "Refresh records" });
    expect({
      icon: button.querySelector("svg") !== null,
      next: button.nextElementSibling?.nextElementSibling,
      text: button.textContent,
    }).toStrictEqual({
      icon: true,
      next: screen.getByRole("button", { name: "Command palette" }),
      text: "",
    });
    button.focus();
    await user.keyboard("{Enter}");
    expect({
      busy: button.getAttribute("aria-busy"),
      disabled: button.getAttribute("aria-disabled"),
    }).toStrictEqual({ busy: "true", disabled: "true" });
    await user.click(button);
    expect(execute).toHaveBeenCalledOnce();
    gate.resolve(null);
    await waitFor(() =>
      expect(button.getAttribute("aria-disabled")).toBeNull()
    );
    expect(button.getAttribute("aria-busy")).toBeNull();
  });

  it("announces refresh failures and allows retry", async () => {
    const execute = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue();
    const user = userEvent.setup();
    mount(
      <AdminHeader
        title="Research"
        commandPalette={false}
        refresh={{ execute, id: "refresh", label: "Refresh records" }}
      />
    );
    const button = screen.getByRole("button", { name: "Refresh records" });
    button.focus();
    await user.keyboard("{Enter}");
    await expect(screen.findByRole("alert")).resolves.toBeTruthy();
    await waitFor(() =>
      expect(button.getAttribute("aria-disabled")).toBeNull()
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("searches and executes explicit commands by keyboard after closing and restores focus", async () => {
    const user = userEvent.setup();
    const execute = vi.fn<() => void>();
    mount(
      <AdminCommandPalette
        commands={[{ execute, id: "research.open", label: "Open research" }]}
      />
    );
    const trigger = screen.getByRole("button", { name: "Command palette" });
    fireEvent.keyDown(document, { ctrlKey: true, key: "k" });
    const dialog = within(
      await screen.findByRole("dialog", { name: "Command palette" })
    );
    await user.type(
      dialog.getByRole("combobox", { name: "Search commands" }),
      "research"
    );
    await user.keyboard("{Enter}");
    await waitFor(() => expect(execute).toHaveBeenCalledOnce());
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("binds parameterized commands through RHF before execution", async () => {
    const user = userEvent.setup();
    const apply = vi.fn<(value: string) => void>();
    const command: AdminCommand = {
      execute: vi.fn<() => void>(),
      id: "query",
      input: { execute: apply, label: "Search query", value: "" },
      label: "Search records",
    };
    mount(<AdminCommandPalette commands={[command]} shortcut={false} />);
    await user.click(screen.getByRole("button", { name: "Command palette" }));
    await user.click(screen.getByRole("option", { name: "Search records" }));
    await user.type(
      screen.getByRole("textbox", { name: "Search query" }),
      "nebula"
    );
    await user.click(screen.getByRole("button", { name: "Apply command" }));
    await waitFor(() => expect(apply).toHaveBeenCalledWith("nebula"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("retains the rejected command draft and clears its error on Back", async () => {
    const user = userEvent.setup();
    const execute = vi
      .fn<(value: string) => Promise<void>>()
      .mockRejectedValue(new Error("Command failed"));
    const command: AdminCommand = {
      execute: vi.fn<() => void>(),
      id: "rename",
      input: { execute, label: "Name", value: "Original" },
      label: "Rename record",
    };
    mount(<AdminCommandPalette commands={[command]} shortcut={false} />);
    await user.click(screen.getByRole("button", { name: "Command palette" }));
    await user.click(screen.getByRole("option", { name: "Rename record" }));
    const name = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Name",
    });
    await user.clear(name);
    await user.type(name, "Edited");
    await user.click(screen.getByRole("button", { name: "Apply command" }));
    await screen.findByRole("alert");
    expect(execute).toHaveBeenCalledExactlyOnceWith("Edited");
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value
    ).toBe("Edited");
    await user.click(screen.getByRole("button", { name: /back/iu }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Search commands" })
    );
  });

  it("rejects invalid command textarea values before execution", async () => {
    const user = userEvent.setup();
    const execute = vi.fn<(value: string) => void>();
    const command: AdminCommand = {
      execute: vi.fn<() => void>(),
      id: "notes",
      input: {
        execute,
        label: "Notes",
        type: "textarea",
        validate: (value) => value.length >= 5,
        value: "",
      },
      label: "Write notes",
    };
    mount(<AdminCommandPalette commands={[command]} shortcut={false} />);
    await user.click(screen.getByRole("button", { name: "Command palette" }));
    await user.click(screen.getByRole("option", { name: "Write notes" }));
    const textarea = screen.getByRole("textbox", { name: "Notes" });
    const apply = screen.getByRole("button", { name: "Apply command" });
    await user.type(textarea, "abc");
    await user.click(apply);
    const error = await screen.findByText(
      "Enter a valid value within the allowed bounds."
    );
    expect(textarea.getAttribute("aria-describedby")).toBe(error.id);
    expect(document.activeElement).toBe(textarea);
    expect(execute).not.toHaveBeenCalled();
    await user.clear(textarea);
    await user.type(textarea, "Ready to publish");
    await user.click(apply);
    await waitFor(() =>
      expect(execute).toHaveBeenCalledExactlyOnceWith("Ready to publish")
    );
  });

  it.each(["{", '["ghost"]', '["alpha"]'])(
    "blocks invalid command choices and permits correction (%s)",
    async (value) => {
      const user = userEvent.setup();
      const execute = vi.fn<(value: string) => void>();
      const command: AdminCommand = {
        execute: vi.fn<() => void>(),
        id: "topics",
        input: {
          execute,
          label: "Topics",
          multiple: true,
          options: [
            { label: "Beta", value: "beta" },
            { label: "Alpha", value: "alpha" },
          ],
          validate: (draft) => draft.includes('"beta"'),
          value,
        },
        label: "Set topics",
      };
      mount(<AdminCommandPalette commands={[command]} shortcut={false} />);
      await user.click(screen.getByRole("button", { name: "Command palette" }));
      await user.click(screen.getByRole("option", { name: "Set topics" }));
      const first = screen.getByRole("checkbox", { name: "Beta" });
      const apply = screen.getByRole("button", { name: "Apply command" });
      await user.click(apply);
      const feedback = await screen.findByRole("alert");
      expect(document.activeElement).toBe(first);
      expect(first.getAttribute("aria-describedby")).toBe(feedback.id);
      expect(execute).not.toHaveBeenCalled();
      await user.keyboard(" ");
      await user.click(apply);
      const expected = value === '["alpha"]' ? '["alpha","beta"]' : '["beta"]';
      await waitFor(() =>
        expect(execute).toHaveBeenCalledExactlyOnceWith(expected)
      );
    }
  );

  it.each([
    { allowEmpty: false, value: "" },
    { allowEmpty: true, value: "draft" },
    { allowEmpty: false, value: "deleted" },
  ])(
    "rejects an invalid command select value ($value)",
    async ({ allowEmpty, value }) => {
      const user = userEvent.setup();
      const execute = vi.fn<(value: string) => void>();
      const command: AdminCommand = {
        execute: vi.fn<() => void>(),
        id: "status",
        input: {
          allowEmpty,
          execute,
          label: "Status",
          options: [
            { label: "Draft", value: "draft" },
            { label: "Published", value: "published" },
          ],
          validate: (next) => next !== "draft",
          value,
        },
        label: "Set status",
      };
      mount(<AdminCommandPalette commands={[command]} shortcut={false} />);
      await user.click(screen.getByRole("button", { name: "Command palette" }));
      await user.click(screen.getByRole("option", { name: "Set status" }));
      await user.click(screen.getByRole("button", { name: "Apply command" }));
      const error = await screen.findByRole("alert");
      const select = screen.getByRole("combobox", { name: "Status" });
      expect(select.getAttribute("aria-describedby")).toBe(error.id);
      expect(select.getAttribute("aria-invalid")).toBe("true");
      expect(document.activeElement).toBe(select);
      expect(execute).not.toHaveBeenCalled();
    }
  );

  it("passes an explicitly allowed empty command select value to the validator and execution", async () => {
    const user = userEvent.setup();
    const execute = vi.fn<(value: string) => void>();
    const validate = vi.fn<(value: string) => boolean>((value) => value === "");
    const command: AdminCommand = {
      execute: vi.fn<() => void>(),
      id: "optional-status",
      input: {
        allowEmpty: true,
        execute,
        label: "Status",
        options: [{ label: "Draft", value: "draft" }],
        validate,
        value: "",
      },
      label: "Filter by status",
    };
    mount(<AdminCommandPalette commands={[command]} shortcut={false} />);
    await user.click(screen.getByRole("button", { name: "Command palette" }));
    await user.click(screen.getByRole("option", { name: "Filter by status" }));
    await user.click(screen.getByRole("button", { name: "Apply command" }));
    await waitFor(() => expect(execute).toHaveBeenCalledExactlyOnceWith(""));
    expect(validate).toHaveBeenCalledExactlyOnceWith("");
  });

  it("honors disabled shortcuts and localized empty state", async () => {
    const user = userEvent.setup();
    mount(<AdminCommandPalette commands={[]} shortcut={false} />, "cs");
    fireEvent.keyDown(document, { ctrlKey: true, key: "k" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Paleta příkazů" }));
    await expect(
      screen.findByText("Žádné odpovídající příkazy.")
    ).resolves.toBeDefined();
  });

  it("preserves grapheme initials and isolates bidirectional account identity", async () => {
    const user = userEvent.setup();
    const name = "👩🏽‍💻 e\u0301lodie";
    const email = "long.account@example.com";
    mount(<AdminAccountMenu user={{ email, name }} />);
    const trigger = screen.getByRole("button", { name: "Account menu" });
    expect(trigger.textContent).toBe("👩🏽‍💻E\u0301");
    await user.click(trigger);
    expect(screen.getByText(name).tagName).toBe("BDI");
    expect(screen.getByText(email).getAttribute("dir")).toBe("ltr");
  });

  it("validates and saves account values through the supplied host callback", async () => {
    const user = userEvent.setup();
    const save = vi.fn<(values: AdminAccountValues) => Promise<void>>(
      async () => {}
    );
    mount(<AdminAccountMenu user={account} onSave={save} />);
    const trigger = screen.getByRole("button", { name: "Account menu" });
    await user.click(trigger);
    await user.click(screen.getByRole("menuitem", { name: "Edit account" }));
    const name = screen.getByRole("textbox", { name: "Display name" });
    await user.clear(name);
    await user.type(name, " Grace Hopper ");
    await user.click(screen.getByRole("button", { name: "Save account" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({
        email: account.email,
        name: "Grace Hopper",
      })
    );
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("announces save failure and permits retry without losing edits", async () => {
    const user = userEvent.setup();
    const save = vi
      .fn<(values: AdminAccountValues) => Promise<void>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue();
    mount(<AdminAccountMenu user={account} onSave={save} />);
    await user.click(screen.getByRole("button", { name: "Account menu" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit account" }));
    await user.click(screen.getByRole("button", { name: "Save account" }));
    await expect(screen.findByRole("alert")).resolves.toBeDefined();
    expect(
      screen
        .getByRole("textbox", { name: "Display name" })
        .getAttribute("value")
    ).toBe(account.name);
    await user.click(screen.getByRole("button", { name: "Save account" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("deduplicates pending account saves and keeps a reopened editor open", async () => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<null>();
    const save = vi.fn<(values: AdminAccountValues) => Promise<void>>(
      async () => {
        await pending.promise;
      }
    );
    mount(<AdminAccountMenu user={account} onSave={save} />);
    const trigger = screen.getByRole("button", { name: "Account menu" });
    const openEditor = async () => {
      await user.click(trigger);
      await user.click(screen.getByRole("menuitem", { name: "Edit account" }));
      return await screen.findByRole("dialog");
    };
    const editor = await openEditor();
    const submit = within(editor).getByRole("button", { name: "Save account" });
    await user.click(submit);
    expect(within(editor).getByRole("status").textContent).toBe(
      "Saving account…"
    );
    const form = submit.closest("form");
    if (!form) {
      throw new Error("Account form missing");
    }
    fireEvent.submit(form);
    await user.click(within(editor).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const reopened = await openEditor();
    pending.resolve(null);
    await pending.promise;
    await user.tab();
    expect(screen.getByRole("dialog")).toBe(reopened);
    expect(within(reopened).getByRole("status").textContent).toBe("");
    expect(save).toHaveBeenCalledOnce();
  });

  it("delegates logout, reports rejection, and permits retry", async () => {
    const user = userEvent.setup();
    const pending = Promise.withResolvers<undefined>();
    const logout = vi
      .fn<() => Promise<void>>()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue();
    mount(<AdminAccountMenu user={account} onLogout={logout} />);
    const trigger = screen.getByRole("button", { name: "Account menu" });
    await user.click(trigger);
    const menu = screen.getByRole("menu", { name: "Account menu" });
    const item = within(menu).getByRole("menuitem", { name: "Log out" });
    const alert = within(menu).getByRole("alert");
    await user.click(item);
    expect(item.getAttribute("aria-disabled")).toBe("true");
    await user.keyboard("{Enter}");
    expect(logout).toHaveBeenCalledOnce();
    pending.reject(new Error("offline"));
    await waitFor(() =>
      expect(alert.textContent).toBe("Unable to log out. Please try again.")
    );
    await user.click(item);
    await waitFor(() => expect(logout).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
