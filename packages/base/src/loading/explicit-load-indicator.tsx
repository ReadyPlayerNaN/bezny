import type { ComponentPropsWithRef } from "react";

import styles from "./explicit-load-indicator.module.scss";

export type ExplicitLoadIndicatorProps = Omit<
  ComponentPropsWithRef<"div">,
  "children" | "dangerouslySetInnerHTML" | "role"
> & {
  /** Localized load status; announced politely, visible inside the veil. */
  label: string;
  showLabel?: boolean;
};

/**
 * Strongest retained-content signal: an explicit user action is replacing the
 * rendered data. A translucent veil with a spinner covers the host region
 * (the host provides the relative positioning context) while the status is
 * announced politely exactly once. Pointer events pass through, so the host
 * keeps owning interaction policies such as inert page rows.
 */
export const ExplicitLoadIndicator = ({
  label,
  showLabel = true,
  className,
  ...props
}: ExplicitLoadIndicatorProps) => (
  <div
    {...props}
    className={[styles.overlay, className].filter(Boolean).join(" ")}
  >
    <output aria-label={label} className={styles.status}>
      {label}
    </output>
    <div aria-hidden="true" className={styles.veil}>
      <span className={styles.spinner} />
      {showLabel && <span className={styles.visibleLabel}>{label}</span>}
    </div>
  </div>
);
