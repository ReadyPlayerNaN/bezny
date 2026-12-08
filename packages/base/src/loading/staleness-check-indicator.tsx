import type { ComponentPropsWithRef } from "react";

import styles from "./staleness-check-indicator.module.scss";

export type StalenessCheckIndicatorProps = Omit<
  ComponentPropsWithRef<"span">,
  "children" | "dangerouslySetInnerHTML" | "tabIndex"
>;

/**
 * Quietest retained-content signal: a staleness probe is verifying already
 * rendered data. Decorative only; a check that settles without reloading
 * needs no announcement, and an escalation announces through its reload.
 */
export const StalenessCheckIndicator = ({
  className,
  ...props
}: StalenessCheckIndicatorProps) => (
  <span
    {...props}
    aria-hidden="true"
    className={[styles.indicator, className].filter(Boolean).join(" ")}
  />
);
