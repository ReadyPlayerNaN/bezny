import { PanelLeft, X } from "lucide-react";
import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { Main } from "../content/heading.js";

import styles from "./shell.module.scss";

export type ShellProps = ComponentPropsWithRef<"div"> & {
  header?: ReactNode;
  navigation?: ReactNode;
  navigationLabel?: string;
  openNavigationLabel?: string;
  closeNavigationLabel?: string;
  /** Localized "Skip to content"; omit to render no skip link. */
  skipLinkLabel?: string;
  footer?: ReactNode;
};

const observeHeaderBlockSize = (header: HTMLElement | null) => {
  const shell = header?.parentElement;
  if (!header || !shell || typeof ResizeObserver === "undefined") {
    return;
  }
  const update = () => {
    shell.style.setProperty(
      "--shell-header-block-size",
      `${header.offsetHeight}px`
    );
  };
  const observer = new ResizeObserver(update);
  observer.observe(header, { box: "border-box" });
  update();
  return () => {
    observer.disconnect();
    shell.style.removeProperty("--shell-header-block-size");
  };
};

// React's client autoFocus focuses at mount. The native attribute lets the
// browser focus Close when the popover opens, if the mobile control is visible.
const markDrawerInitialFocus = (button: HTMLButtonElement | null) => {
  button?.setAttribute("autofocus", "");
};

/** One navigation tree: native HTML owns toggling; SCSS owns every viewport. */
export const Shell = ({
  header,
  navigation,
  navigationLabel = "Entities",
  openNavigationLabel = "Open navigation",
  closeNavigationLabel = "Close navigation",
  skipLinkLabel,
  footer,
  children,
  className,
  ...props
}: ShellProps) => {
  const navigationId = useId();
  const mainId = useId();
  const hasNavigation =
    navigation !== null && navigation !== undefined && navigation !== false;
  const hasHeader = header !== null && header !== undefined && header !== false;
  return (
    <div
      {...props}
      className={[styles.shell, className].filter(Boolean).join(" ")}
      data-navigation={hasNavigation}
    >
      {skipLinkLabel ? (
        <a className={styles.skipLink} href={`#${mainId}`}>
          {skipLinkLabel}
        </a>
      ) : null}
      {(hasNavigation || hasHeader) && (
        <header ref={hasNavigation ? observeHeaderBlockSize : undefined}>
          <div className={styles.toolbar}>
            {hasNavigation && (
              <button
                type="button"
                className={styles.menuTrigger}
                popoverTarget={navigationId}
                popoverTargetAction="toggle"
              >
                <PanelLeft aria-hidden="true" />
                <span className={styles.openLabel}>{openNavigationLabel}</span>
                <span className={styles.closeLabel}>
                  {closeNavigationLabel}
                </span>
              </button>
            )}
            {hasHeader && <div className={styles.headerContent}>{header}</div>}
          </div>
        </header>
      )}
      {hasNavigation && (
        <nav
          id={navigationId}
          className={styles.navigation}
          aria-label={navigationLabel}
          popover="auto"
        >
          <div className={styles.navigationHeader}>
            <strong>{navigationLabel}</strong>
            <button
              type="button"
              className={styles.closeButton}
              ref={markDrawerInitialFocus}
              popoverTarget={navigationId}
              popoverTargetAction="hide"
              aria-label={closeNavigationLabel}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          {navigation}
        </nav>
      )}
      <div className={styles.mainSlot}>
        <div className={styles.mainScrollport}>
          <Main id={mainId} tabIndex={-1}>
            {children}
          </Main>
        </div>
      </div>
      {footer !== null && footer !== undefined && footer !== false && (
        <footer>{footer}</footer>
      )}
    </div>
  );
};
