import { adminSelectionAtom } from "@bezny/admin/entities";
import { createMemoryHistory } from "@tanstack/react-router";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createDemoApplication, DemoApp } from "../src/demo-application.js";
import type { DemoApplication } from "../src/demo-application.js";
import { editorialSessionTokenKey } from "../src/editorial-auth-session.js";
import { editorialUserAtom } from "../src/editorial-auth-state.js";

const applications: DemoApplication[] = [];
const renderLogin = async (locale = "en", path = "/articles") => {
  const application = createDemoApplication(
    createMemoryHistory({ initialEntries: [path] }),
    locale
  );
  applications.push(application);
  render(<DemoApp application={application} />);
  await screen.findByRole("button", {
    name: application.i18n.t("authentication:submit"),
  });
  return { application, user: userEvent.setup() };
};
const openAccount = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: "Account menu" }));
  return within(await screen.findByRole("menu", { name: "Account menu" }));
};

describe("demo authentication", () => {
  afterEach(() => {
    cleanup();
    for (const application of applications.splice(0)) {
      application.dispose();
    }
    vi.restoreAllMocks();
  });

  it("starts logged out on deep links, rejects wrong credentials and signs in without storing passwords", async () => {
    const { application, user } = await renderLogin("en", "/pages/1/edit");
    expect(screen.queryByRole("navigation")).toBeNull();
    const email = screen.getByRole("textbox", { name: "Email" });
    await user.type(email, "editor@example.com");
    const password = screen.getByLabelText(/^Password/u);
    await user.type(password, "incorrect{Enter}");
    await screen.findByText(
      "Unable to sign in. Use the demo credentials or try a social login."
    );
    expect(application.store.get(editorialUserAtom)).toBeNull();
    await user.clear(password);
    await user.type(password, "bezny-demo{Enter}");
    await screen.findByRole("textbox", { name: "Title" });
    expect(application.router.state.location.pathname).toBe("/pages/1/edit");
    expect(application.store.get(editorialUserAtom)).toStrictEqual({
      email: "editor@example.com",
      name: "Demo Editor",
      provider: "email",
    });
    expect(screen.queryByLabelText(/^Password/u)).toBeNull();
  });

  it("shows only the provider logos and gives each button a name and title", async () => {
    await renderLogin();
    const google = screen.getByRole("button", { name: "Google" });
    const github = screen.getByRole("button", { name: "GitHub" });
    expect([google, github].map((button) => button.textContent)).toStrictEqual([
      "",
      "",
    ]);
    expect([google.title, github.title]).toStrictEqual(["Google", "GitHub"]);
    expect(google.querySelector("svg path")).not.toBeNull();
    expect(github.querySelector("svg path")).not.toBeNull();
  });

  it.each([
    { id: "google", initials: "GE", provider: "Google" },
    { id: "github", initials: "GE", provider: "GitHub" },
  ])(
    "simulates $provider sign-in and returns to a clean login on logout",
    async ({ provider, id, initials }) => {
      const { application, user } = await renderLogin();
      const button = screen.getByRole("button", { name: provider });
      button.focus();
      await user.keyboard("{Enter}");
      await screen.findByRole("heading", { name: "Welcome to Bezny" });
      expect(application.store.get(editorialUserAtom)?.provider).toBe(id);
      expect(
        screen.getByRole("button", { name: "Account menu" }).textContent
      ).toBe(initials);
      await user.click(
        screen.getByRole("checkbox", { name: "Select Welcome to Bezny" })
      );
      const menu = await openAccount(user);
      await user.click(menu.getByRole("menuitem", { name: "Log out" }));
      await screen.findByRole("heading", { name: "Sign in to Bezny" });
      expect(application.store.get(editorialUserAtom)).toBeNull();
      expect(application.store.get(adminSelectionAtom)).toBeNull();
      expect(
        (screen.getByLabelText(/^Password/u) as HTMLInputElement).value
      ).toBe("");
    }
  );

  it("edits the account with validation and returns focus to the avatar", async () => {
    const { application, user } = await renderLogin();
    await user.click(screen.getByRole("button", { name: "GitHub" }));
    const menu = await openAccount(user);
    await user.click(menu.getByRole("menuitem", { name: "Edit account" }));
    const dialog = within(
      await screen.findByRole("dialog", { name: "Edit account" })
    );
    const name = dialog.getByRole("textbox", { name: "Display name" });
    await waitFor(() => expect(document.activeElement).toBe(name));
    await user.clear(name);
    await user.click(dialog.getByRole("button", { name: "Save account" }));
    await dialog.findByText("Enter your name.");
    await user.type(name, "Ada Lovelace");
    const email = dialog.getByRole("textbox", { name: "Email" });
    await user.clear(email);
    await user.type(email, "ada@example.com");
    await user.click(dialog.getByRole("button", { name: "Save account" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(application.store.get(editorialUserAtom)).toStrictEqual({
      email: "ada@example.com",
      name: "Ada Lovelace",
      provider: "github",
    });
    const avatar = screen.getByRole("button", { name: "Account menu" });
    expect(avatar.textContent).toBe("AL");
    await waitFor(() => expect(document.activeElement).toBe(avatar));
  });

  it("cancels account edits with Escape and keeps menu keyboard navigation and focus return", async () => {
    const { application, user } = await renderLogin();
    await user.click(screen.getByRole("button", { name: "Google" }));
    const trigger = screen.getByRole("button", { name: "Account menu" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const edit = await screen.findByRole("menuitem", { name: "Edit account" });
    await waitFor(() => expect(document.activeElement).toBe(edit));
    await user.keyboard("{Enter}");
    const name = await screen.findByRole("textbox", { name: "Display name" });
    await user.clear(name);
    await user.type(name, "Unsaved");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(application.store.get(editorialUserAtom)?.name).toBe(
      "Google Editor"
    );
    await user.keyboard("{ArrowDown}");
    const reopenedEdit = await screen.findByRole("menuitem", {
      name: "Edit account",
    });
    await waitFor(() => expect(document.activeElement).toBe(reopenedEdit));
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(document.activeElement?.getAttribute("role")).toBe("menuitemradio");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it.each([
    {
      dir: "ltr",
      locale: "cs",
      menu: "Nabídka účtu",
      providers: "Další možnosti přihlášení",
      title: "Přihlášení do Bezny",
    },
    {
      dir: "rtl",
      locale: "ar",
      menu: "قائمة الحساب",
      providers: "خيارات تسجيل دخول أخرى",
      title: "تسجيل الدخول إلى بيزني",
    },
  ])(
    "localizes login and avatar menu in $locale",
    async ({ locale, title, menu, dir, providers }) => {
      const { application, user } = await renderLogin(locale);
      expect(screen.getByRole("heading", { name: title })).toBeTruthy();
      expect(document.documentElement.dir).toBe(dir);
      const options = within(screen.getByRole("group", { name: providers }));
      expect(options.getByRole("button", { name: "GitHub" })).toBeTruthy();
      await user.click(options.getByRole("button", { name: "Google" }));
      await user.click(screen.getByRole("button", { name: menu }));
      const accountMenu = await screen.findByRole("menu", { name: menu });
      expect(accountMenu.getAttribute("dir")).toBe(dir);
      const selected = within(accountMenu).getByRole("menuitemradio", {
        name: application.i18n.t("beznyAdmin:language", {
          language: locale === "cs" ? "Čeština" : "العربية",
        }),
      });
      expect(selected.getAttribute("aria-checked")).toBe("true");
    }
  );

  it.each(["email", "Google", "GitHub"])(
    "restores %s login from a simulated token after refresh and clears it on logout",
    async (provider) => {
      const { application, user } = await renderLogin();
      if (provider === "email") {
        await user.type(
          screen.getByRole("textbox", { name: "Email" }),
          "editor@example.com"
        );
        await user.type(
          screen.getByLabelText(/^Password/u),
          "bezny-demo{Enter}"
        );
      } else {
        await user.click(screen.getByRole("button", { name: provider }));
      }
      await screen.findByRole("button", { name: "Account menu" });
      expect(window.localStorage.getItem(editorialSessionTokenKey)).toBeNull();
      const identity = application.store.get(editorialUserAtom);
      cleanup();
      application.dispose();
      const refreshed = createDemoApplication(
        createMemoryHistory({ initialEntries: ["/pages/1/edit"] })
      );
      applications.push(refreshed);
      render(<DemoApp application={refreshed} />);
      await screen.findByRole("textbox", { name: "Title" });
      expect(refreshed.store.get(editorialUserAtom)).toStrictEqual(identity);
      const menu = await openAccount(user);
      await user.click(menu.getByRole("menuitem", { name: "Log out" }));
      await screen.findByRole("heading", { name: "Sign in to Bezny" });
      expect(window.localStorage.getItem(editorialSessionTokenKey)).toBeNull();
      cleanup();
      refreshed.dispose();
      await renderLogin();
    }
  );

  it("restores edited profile details from the shared backend after refresh", async () => {
    const { application, user } = await renderLogin();
    await user.click(screen.getByRole("button", { name: "Google" }));
    const menu = await openAccount(user);
    await user.click(menu.getByRole("menuitem", { name: "Edit account" }));
    const name = await screen.findByRole("textbox", { name: "Display name" });
    await user.clear(name);
    await user.type(name, "Ada Lovelace");
    const email = screen.getByRole("textbox", { name: "Email" });
    await user.clear(email);
    await user.type(email, "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Save account" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.localStorage.getItem(editorialSessionTokenKey)).toBeNull();
    cleanup();
    application.dispose();
    const refreshed = createDemoApplication(
      createMemoryHistory({ initialEntries: ["/articles"] })
    );
    applications.push(refreshed);
    render(<DemoApp application={refreshed} />);
    const avatar = await screen.findByRole("button", { name: "Account menu" });
    expect(avatar.textContent).toBe("AL");
    expect(refreshed.store.get(editorialUserAtom)).toStrictEqual({
      email: "ada@example.com",
      name: "Ada Lovelace",
      provider: "google",
    });
  });

  it("rejects invalid tokens instead of trusting browser-stored identity", async () => {
    window.localStorage.setItem(
      editorialSessionTokenKey,
      JSON.stringify({
        email: "editor@example.com",
        name: "Forged Editor",
        provider: "email",
      })
    );
    const { application } = await renderLogin();
    expect(application.store.get(editorialUserAtom)).toBeNull();
    expect(window.localStorage.getItem(editorialSessionTokenKey)).toBeNull();
  });

  it("simulates sign-in, refresh and logout without authentication network requests", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("No network allowed"));
    const { application, user } = await renderLogin();
    await user.click(screen.getByRole("button", { name: "Google" }));
    await screen.findByRole("button", { name: "Account menu" });
    cleanup();
    application.dispose();
    const refreshed = createDemoApplication(
      createMemoryHistory({ initialEntries: ["/articles"] })
    );
    applications.push(refreshed);
    render(<DemoApp application={refreshed} />);
    const menu = await openAccount(user);
    await user.click(menu.getByRole("menuitem", { name: "Log out" }));
    await screen.findByRole("heading", { name: "Sign in to Bezny" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("keeps sessions application-scoped and clears the user on disposal", async () => {
    const { application, user } = await renderLogin();
    await user.click(screen.getByRole("button", { name: "Google" }));
    await screen.findByRole("button", { name: "Account menu" });
    const other = createDemoApplication(
      createMemoryHistory({ initialEntries: ["/articles"] })
    );
    applications.push(other);
    await other.authenticationReady;
    expect(other.store.get(editorialUserAtom)).toStrictEqual(
      application.store.get(editorialUserAtom)
    );
    cleanup();
    application.dispose();
    expect(application.store.get(editorialUserAtom)).toBeNull();
  });
});
