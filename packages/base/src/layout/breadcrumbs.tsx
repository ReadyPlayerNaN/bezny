import { Children, cloneElement, isValidElement } from "react";
import type { AriaAttributes, ComponentPropsWithRef } from "react";

import styles from "./breadcrumbs.module.scss";

export type BreadcrumbItemProps = ComponentPropsWithRef<"li">;

export const BreadcrumbItem = ({
  children,
  className,
  ...props
}: BreadcrumbItemProps) => (
  <li {...props} className={[styles.item, className].filter(Boolean).join(" ")}>
    <span aria-hidden="true" className={styles.separator}>
      /
    </span>
    {children}
  </li>
);

export type BreadcrumbsProps = ComponentPropsWithRef<"nav">;

export const Breadcrumbs = ({
  "aria-label": label = "Breadcrumb",
  children,
  ...props
}: BreadcrumbsProps) => {
  // oxlint-disable-next-line react/no-react-children -- Inspect direct trail items and omit empty conditional children.
  const items = Children.toArray(children);
  if (items.length === 0) {
    return null;
  }
  const last = items.at(-1);
  if (
    isValidElement<AriaAttributes>(last) &&
    last.props["aria-current"] === undefined
  ) {
    // oxlint-disable-next-line react/no-clone-element -- Mark the final item without wrapping it or replacing its props or ref.
    items[items.length - 1] = cloneElement(last, { "aria-current": "page" });
  }

  return (
    <nav {...props} aria-label={label}>
      <ol className={styles.trail}>{items}</ol>
    </nav>
  );
};
