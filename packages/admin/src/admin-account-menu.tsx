import {
  Avatar,
  AvatarImage,
  AvatarFallback,
  Button,
  IconButton,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Submit,
  TextField,
  EmailField,
} from "@bezny/base";
import type { DialogContentProps } from "@bezny/base";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";

import styles from "./admin-chrome.module.scss";

export interface AdminAccountUser {
  name: string;
  email: string;
  avatarUrl?: string;
}
export type AdminAccountValues = Pick<AdminAccountUser, "name" | "email">;
export interface AdminAccountMenuProps {
  user: AdminAccountUser;
  onSave?: (values: AdminAccountValues) => Promise<void>;
  onLogout?: () => Promise<void>;
  description?: ReactNode;
  children?: ReactNode;
  container?: DialogContentProps["container"];
}
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const AccountForm = ({
  user,
  onSave,
}: {
  user: AdminAccountUser;
  onSave: (values: AdminAccountValues) => Promise<void>;
}) => {
  const { t } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const form = useForm<AdminAccountValues>({
    defaultValues: { email: user.email, name: user.name },
  });
  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={async (event) => {
        await form.handleSubmit(async (values) => {
          if (pending.current) {
            return;
          }
          pending.current = true;
          setSaving(true);
          try {
            await onSave({
              email: values.email.trim(),
              name: values.name.trim(),
            });
          } catch {
            form.setError("root", { message: t("accountError") });
          }
          pending.current = false;
          setSaving(false);
        })(event);
      }}
    >
      <TextField<AdminAccountValues>
        control={form.control}
        name="name"
        label={t("name")}
        autoComplete="name"
        rules={{
          validate: (value) => value.trim().length > 0 || t("nameRequired"),
        }}
      />
      <EmailField<AdminAccountValues>
        control={form.control}
        name="email"
        label={t("email")}
        autoComplete="email"
        rules={{
          pattern: { message: t("emailInvalid"), value: emailPattern },
          required: t("emailRequired"),
        }}
      />
      {form.formState.errors.root && (
        <p role="alert">{form.formState.errors.root.message}</p>
      )}
      <div className={styles.actions}>
        <Submit loading={saving || form.formState.isSubmitting}>
          {t("saveAccount")}
        </Submit>
        <DialogClose asChild>
          <Button variant="secondary">{t("cancel")}</Button>
        </DialogClose>
        <output>{saving ? t("accountSaving") : ""}</output>
      </div>
    </form>
  );
};

/** Package-owned UI; the host retains authentication, persistence and session cleanup. */
export const AdminAccountMenu = ({
  user,
  onSave,
  onLogout,
  description,
  children,
  container,
}: AdminAccountMenuProps) => {
  const { t, i18n } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const portalContainer = container ?? portalHost;
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const editSession = useRef(0);
  const [formKey, setFormKey] = useState(0);
  const changeEditing = (open: boolean) => {
    editSession.current += 1;
    if (open) {
      setFormKey(editSession.current);
    }
    setEditing(open);
  };
  const initials =
    user.name
      .trim()
      .split(/\s+/u)
      .slice(0, 2)
      .map((part) => graphemes.segment(part).containing(0)?.segment)
      .join("")
      .toLocaleUpperCase(i18n.resolvedLanguage) || "?";
  const handleSave = async (values: AdminAccountValues) => {
    const session = editSession.current;
    await onSave?.(values);
    if (session === editSession.current) {
      changeEditing(false);
    }
  };
  return (
    <Dialog open={editing} onOpenChange={changeEditing}>
      <div className={styles.portalHost} ref={setPortalHost} />
      <DropdownMenu dir={i18n.dir()} open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <IconButton
            className={styles.iconAction}
            variant="secondary"
            ref={triggerRef}
            aria-label={t("accountMenu")}
            icon={
              user.avatarUrl ? (
                <Avatar size="small" aria-hidden="true">
                  <AvatarImage src={user.avatarUrl} alt={user.name} />
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
              ) : (
                <span aria-hidden="true">{initials}</span>
              )
            }
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          container={portalContainer}
          lang={language}
          aria-label={t("accountMenu")}
          onKeyDownCapture={(event) => {
            const menu = event.currentTarget;
            if (
              !logoutError ||
              !(event.target instanceof Element) ||
              event.target.closest('[role="menu"]') !== menu ||
              event.defaultPrevented ||
              menu.scrollHeight <= menu.clientHeight ||
              (event.key !== "PageDown" && event.key !== "PageUp")
            ) {
              return;
            }
            // Page through long feedback without moving the Radix item focus.
            event.preventDefault();
            menu.scrollTop +=
              event.key === "PageDown" ? menu.clientHeight : -menu.clientHeight;
          }}
          onCloseAutoFocus={(event) => {
            if (editing) {
              event.preventDefault();
            }
          }}
        >
          <DropdownMenuLabel>
            <bdi>{user.name}</bdi>
            <br />
            <bdi dir="ltr">{user.email}</bdi>
          </DropdownMenuLabel>
          {onSave && (
            <DropdownMenuItem onSelect={() => changeEditing(true)}>
              {t("editAccount")}
            </DropdownMenuItem>
          )}
          {children && (
            <>
              <DropdownMenuSeparator />
              {children}
            </>
          )}
          {onLogout && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={loggingOut}
                onSelect={async (event) => {
                  event.preventDefault();
                  setLogoutError(false);
                  setLoggingOut(true);
                  try {
                    await onLogout();
                    setMenuOpen(false);
                  } catch {
                    setLogoutError(true);
                  }
                  setLoggingOut(false);
                }}
              >
                {t("logout")}
              </DropdownMenuItem>
              <div role="alert">
                {logoutError && (
                  <DropdownMenuLabel>{t("logoutError")}</DropdownMenuLabel>
                )}
              </div>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {onSave && (
        <DialogContent
          container={portalContainer}
          lang={language}
          dir={i18n.dir()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          <DialogTitle>{t("editAccount")}</DialogTitle>
          <DialogDescription>
            {description ?? t("accountDescription")}
          </DialogDescription>
          <AccountForm key={formKey} user={user} onSave={handleSave} />
        </DialogContent>
      )}
    </Dialog>
  );
};
