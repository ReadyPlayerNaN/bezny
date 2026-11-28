import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  IconButton,
} from "@bezny/base";
import { SquareMenu, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAdminEntityCommands } from "./admin-entity-commands.js";
import { useAdminEntityContext } from "./admin-entity-context.js";
import type { AdminCommand } from "./admin-entity-model.js";

import styles from "./admin-selection.module.scss";

const reserveSelectionSpace = (bar: HTMLFieldSetElement) => {
  const main = bar.closest("main");
  if (!main) {
    return;
  }
  const sync = () => {
    main.style.setProperty("--admin-selection-height", `${bar.offsetHeight}px`);
  };
  sync();
  const observer = new ResizeObserver(sync);
  observer.observe(bar, { box: "border-box" });
  const revealFocus = ({ target }: FocusEvent) => {
    if (!(target instanceof HTMLElement) || bar.contains(target)) {
      return;
    }
    const focus = target.getBoundingClientRect();
    const overlay = bar.getBoundingClientRect();
    if (
      focus.top < overlay.bottom &&
      focus.bottom > overlay.top &&
      focus.left < overlay.right &&
      focus.right > overlay.left
    ) {
      target.scrollIntoView({ block: "center", inline: "nearest" });
    }
  };
  main.addEventListener("focusin", revealFocus);
  return () => {
    observer.disconnect();
    main.removeEventListener("focusin", revealFocus);
    main.style.removeProperty("--admin-selection-height");
  };
};

/** Viewport toolbar for the shared row/palette selection command catalog. */
export const AdminSelectionBar = () => {
  const { entity, selectedIds } = useAdminEntityContext();
  const { selectionCommands } = useAdminEntityCommands();
  const { t, i18n } = useTranslation("beznyAdmin");
  const language = i18n.resolvedLanguage ?? i18n.language;
  const formatter = useMemo(() => new Intl.NumberFormat(language), [language]);
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef<AdminCommand | null>(null);
  const [failed, setFailed] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const bindContainer = useCallback((element: HTMLFieldSetElement | null) => {
    setContainer(element?.closest<HTMLElement>("[dir]") ?? null);
    if (element && typeof ResizeObserver !== "undefined") {
      return reserveSelectionSpace(element);
    }
  }, []);
  const clear = selectionCommands.find(
    (command) => command.id === `${entity?.key}.selection.clear`
  );
  const actions = selectionCommands.filter((command) => command !== clear);
  const execute = async (command: AdminCommand) => {
    setFailed(false);
    try {
      await command.execute();
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  };
  if (selectedIds.length === 0 || !clear) {
    return null;
  }
  const formattedCount = formatter.format(selectedIds.length);
  return (
    <fieldset
      ref={bindContainer}
      className={styles.selectionBar}
      aria-label={t("defaults.selectionBar")}
    >
      <span aria-live="polite">
        {t("defaults.selectionCount", {
          count: selectedIds.length,
          formattedCount,
        })}
      </span>
      <DropdownMenu dir={i18n.dir()}>
        <DropdownMenuTrigger asChild>
          <IconButton
            ref={trigger}
            variant="secondary"
            icon={SquareMenu}
            aria-label={t("defaults.selectionActions")}
            disabled={actions.length === 0}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          container={container}
          side="top"
          align="center"
          aria-label={t("defaults.selectionActions")}
          onCloseAutoFocus={(event) => {
            const command = pending.current;
            pending.current = null;
            if (command) {
              // Close the menu before opening a dialog, with its trigger as the return-focus target.
              event.preventDefault();
              trigger.current?.focus();
              void execute(command);
            }
          }}
        >
          {actions.map((command) => (
            <DropdownMenuItem
              key={command.id}
              tone={command.destructive ? "critical" : "secondary"}
              onSelect={() => {
                pending.current = command;
              }}
            >
              {command.menuLabel ?? command.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <IconButton
        variant="secondary"
        icon={X}
        aria-label={clear.label}
        onClick={async ({ currentTarget: button }) => {
          const scope = button.closest("main") ?? container;
          const selected = new Set(selectedIds);
          const row = [
            ...(scope?.querySelectorAll<HTMLElement>("[data-selection-id]") ??
              []),
          ].find(({ dataset }) => selected.has(dataset.selectionId ?? ""));
          if (!(await execute(clear))) {
            return;
          }
          const { activeElement, body } = button.ownerDocument;
          if (activeElement === button || activeElement === body) {
            row?.focus();
          }
        }}
      />
      {failed && <span role="alert">{t("error")}</span>}
    </fieldset>
  );
};
