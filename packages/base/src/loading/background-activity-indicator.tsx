import type { ComponentPropsWithRef } from "react";

import styles from "./background-activity-indicator.module.scss";

/** Background data activity on already rendered content. */
export type BackgroundActivityState = "checking" | "reloading";

export type BackgroundActivityIndicatorProps = Omit<
  ComponentPropsWithRef<"span">,
  "children" | "dangerouslySetInnerHTML"
> & {
  /**
   * Current background activity, or null when the rendered data is settled.
   * Render the indicator permanently inside the positioned region: state
   * flips then animate as CSS transitions, including the entry and exit.
   */
  state: BackgroundActivityState | null;
  /**
   * Localized reload status announced politely while reloading; a check that
   * settles without reloading needs no announcement.
   */
  label?: string;
};

/**
 * One quiet dot for both background phases on retained content: small while
 * a staleness probe verifies currency, growing and continuing its pulse
 * while a background reload fetches updates. The dot is decorative; the
 * escalation announces through its polite status exactly once.
 */
export const BackgroundActivityIndicator = ({
  state,
  label,
  className,
  ...props
}: BackgroundActivityIndicatorProps) => (
  <span
    {...props}
    data-active={state !== null || undefined}
    data-state={state ?? undefined}
    className={[styles.indicator, className].filter(Boolean).join(" ")}
  >
    {state === "reloading" && label ? (
      <output aria-label={label} className={styles.status}>
        {label}
      </output>
    ) : null}
    <span aria-hidden="true" className={styles.dot} />
  </span>
);
