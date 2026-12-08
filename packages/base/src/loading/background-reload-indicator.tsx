import type { ComponentPropsWithRef } from "react";

import styles from "./background-reload-indicator.module.scss";

export type BackgroundReloadIndicatorProps = Omit<
  ComponentPropsWithRef<"div">,
  "children" | "dangerouslySetInnerHTML" | "role"
> & {
  /** Localized reload status; announced politely, visible with `showLabel`. */
  label: string;
  showLabel?: boolean;
};

/**
 * Retained content stays readable and interactive while a background process
 * fetches updates: an indeterminate strip sweeps along the host region's top
 * edge (the host provides the relative positioning context) and one status is
 * announced politely. No data has been replaced yet, so nothing is obscured.
 */
export const BackgroundReloadIndicator = ({
  label,
  showLabel = false,
  className,
  ...props
}: BackgroundReloadIndicatorProps) => (
  <div
    {...props}
    className={[styles.indicator, className].filter(Boolean).join(" ")}
  >
    <output
      aria-label={label}
      className={showLabel ? styles.visibleStatus : styles.status}
    >
      {label}
    </output>
    <span aria-hidden="true" className={styles.strip} />
  </div>
);
