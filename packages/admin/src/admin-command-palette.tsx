import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  IconButton,
} from "@bezny/base";
import type { DialogContentProps } from "@bezny/base";
import { Command as CommandMenu } from "cmdk";
import { useAtomValue } from "jotai";
import { Command, Search, ChevronRight } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { AdminCommandInput } from "./admin-command-input.js";
import { useAdminEntityCommands } from "./admin-entity-commands.js";
import type { AdminCommand } from "./admin-entity-model.js";
import { adminSearchContextAtom } from "./admin-remote-search.js";
import type { AdminSearchContext } from "./admin-remote-search.js";
import { AdminSearchGroup } from "./admin-search-group.js";

import styles from "./admin-chrome.module.scss";

export const adminCommandPaletteTriggerId = "command-palette-trigger";
export interface AdminCommandPaletteProps {
  /** Omit to consume the registered admin catalog. */
  commands?: readonly AdminCommand[];
  triggerId?: string;
  shortcut?: boolean;
  container?: DialogContentProps["container"];
}
const focusPaletteFailure = (message: HTMLParagraphElement | null) => {
  if (!message) {
    return;
  }
  // Run after the portaled editor's autofocus, and cancel if the alert unmounts.
  const frame = requestAnimationFrame(() => {
    message.focus({ preventScroll: true });
    message.scrollIntoView?.({ block: "start" });
  });
  return () => cancelAnimationFrame(frame);
};

const CommandPalette = ({
  commands,
  triggerId = adminCommandPaletteTriggerId,
  shortcut = true,
  container,
  searchContext,
}: AdminCommandPaletteProps & {
  commands: readonly AdminCommand[];
  searchContext?: AdminSearchContext | null;
}) => {
  const { t, i18n } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const language = i18n.resolvedLanguage ?? i18n.language;
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const remoteQuery = open ? query.trim().slice(0, 200) : "";
  const [feedbackHost, setFeedbackHost] = useState<HTMLDivElement | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const [failure, setFailure] = useState(false);
  const [editing, setEditing] = useState<AdminCommand | null>(null);
  if (editing && !commands.some((command) => command.id === editing.id)) {
    setEditing(null);
  }
  const closeSearch = useEffectEvent(() => {
    if (!editing) {
      setOpen(false);
      setQuery("");
      setFailure(false);
    }
  });
  const lifecycleSignal = searchContext?.hasRegisteredSources
    ? searchContext.signal
    : undefined;
  useEffect(() => {
    if (!lifecycleSignal) {
      return;
    }
    const abort = () => closeSearch();
    lifecycleSignal.addEventListener("abort", abort);
    return () => lifecycleSignal.removeEventListener("abort", abort);
  }, [lifecycleSignal]);
  const pendingCommand = useRef<AdminCommand | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    setFailure(false);
    if (nextOpen) {
      setQuery("");
      setEditing(null);
    }
  };
  useEffect(() => {
    if (!shortcut) {
      return;
    }
    const handleShortcut = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        event.altKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "k"
      ) {
        return;
      }
      if (
        !open &&
        document.querySelector('[role="dialog"], [role="alertdialog"]')
      ) {
        return;
      }
      event.preventDefault();
      setOpen((current) => !current);
      if (!open) {
        setQuery("");
        setEditing(null);
      }
    };
    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, [open, shortcut]);
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <IconButton
          className={styles.iconAction}
          ref={trigger}
          id={triggerId}
          variant="secondary"
          icon={Command}
          aria-label={t("palette")}
          aria-keyshortcuts={shortcut ? "Control+k Meta+k" : undefined}
        />
      </DialogTrigger>
      <DialogContent
        container={container ?? portalHost}
        lang={language}
        className={styles.palette}
        aria-describedby={undefined}
        dir={i18n.dir()}
        onFocus={(event) => {
          if (event.target instanceof HTMLTextAreaElement) {
            event.target.scrollIntoView?.({
              block: "nearest",
              inline: "nearest",
            });
          }
        }}
        onCloseAutoFocus={async (event) => {
          const command = pendingCommand.current;
          pendingCommand.current = null;
          if (command) {
            event.preventDefault();
            trigger.current?.focus();
            try {
              await command.execute();
            } catch {
              setFailure(true);
              setOpen(true);
            }
          }
        }}
      >
        <DialogTitle className={styles.paletteTitle}>
          {t("palette")}
        </DialogTitle>
        {failure && (
          <p ref={focusPaletteFailure} role="alert" tabIndex={-1}>
            {t("commandError")}
          </p>
        )}
        {editing ? (
          <div className={styles.paletteEditor}>
            <AdminCommandInput
              key={editing.id}
              command={editing}
              cancel={() => {
                setFailure(false);
                setEditing(null);
              }}
              apply={(value) => {
                const { input } = editing;
                if (!input) {
                  return;
                }
                // A rejected command remounts the editor with the submitted draft.
                setEditing({ ...editing, input: { ...input, value } });
                setFailure(false);
                pendingCommand.current = {
                  ...editing,
                  execute: () => input.execute(value),
                };
                setOpen(false);
              }}
            />
          </div>
        ) : (
          <CommandMenu
            className={styles.paletteResults}
            label={t("searchCommands")}
            loop
            vimBindings={false}
          >
            <div className={styles.paletteSearch}>
              <Search aria-hidden="true" className={styles.paletteIcon} />
              <CommandMenu.Input
                ref={searchInput}
                autoFocus
                className={styles.paletteInput}
                aria-label={t("searchCommands")}
                placeholder={t("searchCommands")}
                value={query}
                maxLength={200}
                onValueChange={setQuery}
              />
              <DialogClose asChild>
                <button
                  type="button"
                  className={styles.paletteDismiss}
                  aria-label={t("closePalette")}
                >
                  <kbd>Esc</kbd>
                </button>
              </DialogClose>
            </div>
            <CommandMenu.List className={styles.commands} label={t("commands")}>
              {(!searchContext?.sources.length || !query.trim()) && (
                <CommandMenu.Empty className={styles.paletteEmpty}>
                  <output>{t("noCommands")}</output>
                </CommandMenu.Empty>
              )}
              {commands.map((command) => (
                <CommandMenu.Item
                  key={command.id}
                  value={command.id}
                  keywords={[command.label]}
                  className={styles.paletteItem}
                  data-destructive={command.destructive || undefined}
                  onSelect={() => {
                    if (command.input) {
                      setEditing(command);
                    } else {
                      pendingCommand.current = command;
                      setOpen(false);
                    }
                  }}
                >
                  <span>{command.label}</span>
                  {!command.input && (
                    <kbd aria-hidden="true" className={styles.paletteEnter}>
                      ↵
                    </kbd>
                  )}
                  {command.input && (
                    <ChevronRight
                      aria-hidden="true"
                      className={styles.paletteIcon}
                    />
                  )}
                </CommandMenu.Item>
              ))}
              {feedbackHost &&
                remoteQuery &&
                searchContext?.sources.map(({ source, signal }) => (
                  <AdminSearchGroup
                    key={JSON.stringify([source.id, remoteQuery])}
                    source={source}
                    signal={signal}
                    locale={searchContext.locale}
                    query={remoteQuery}
                    feedbackHost={feedbackHost}
                    focusSearch={() => searchInput.current?.focus()}
                    select={(command) => {
                      pendingCommand.current = command;
                      setOpen(false);
                    }}
                  />
                ))}
            </CommandMenu.List>
            <div className={styles.remoteFeedback} ref={setFeedbackHost} />
          </CommandMenu>
        )}
      </DialogContent>
      <div className={styles.portalHost} ref={setPortalHost} />
    </Dialog>
  );
};

const ConnectedPalette = (props: AdminCommandPaletteProps) => {
  const { paletteCommands } = useAdminEntityCommands();
  const searchContext = useAtomValue(adminSearchContextAtom);
  return (
    <CommandPalette
      {...props}
      commands={paletteCommands}
      searchContext={searchContext}
    />
  );
};
export const AdminCommandPalette = (props: AdminCommandPaletteProps) =>
  props.commands === undefined ? (
    <ConnectedPalette {...props} />
  ) : (
    <CommandPalette {...props} commands={props.commands} />
  );
