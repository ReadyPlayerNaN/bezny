import type { ReactNode } from "react";

import { Badge } from "./badge.js";
import type { BadgeType } from "./badge.js";

import styles from "../controls/action-group.module.scss";

export interface InlineAlertProps {
  tone?: Exclude<BadgeType, "neutral">;
  label?: string;
  children: ReactNode;
  actions?: ReactNode;
  id?: string;
}
const labels = {
  critical: "Error",
  info: "Information",
  success: "Success",
  warning: "Warning",
};

export const InlineAlert = ({
  tone = "info",
  label = labels[tone],
  children,
  actions,
  id,
}: InlineAlertProps) => (
  <div className={styles.stack} id={id}>
    <div
      role={tone === "critical" ? "alert" : "status"}
      className={styles.actions}
    >
      <Badge type={tone}>{label}</Badge>
      <div>{children}</div>
    </div>
    {actions && <div className={styles.actions}>{actions}</div>}
  </div>
);
