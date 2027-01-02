import type { ReactNode } from "react";
import { useId } from "react";

import { Card, CardBody, CardTitle } from "./card.js";

import styles from "../controls/action-group.module.scss";

export interface EmptyStateProps {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}
export const EmptyState = ({ title, children, actions }: EmptyStateProps) => {
  const headingId = useId();
  return (
    <Card aria-labelledby={headingId}>
      <CardTitle id={headingId}>{title}</CardTitle>
      {(children || actions) && (
        <CardBody>
          {children}
          {actions && <div className={styles.actions}>{actions}</div>}
        </CardBody>
      )}
    </Card>
  );
};
