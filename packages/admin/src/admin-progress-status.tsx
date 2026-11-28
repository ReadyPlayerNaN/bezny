import type { ReactNode } from "react";

import styles from "./admin-chrome.module.scss";

/** Keep the live region mounted; the surrounding action owns its busy state. */
export const AdminProgressStatus = ({ children }: { children?: ReactNode }) => (
  <output className={styles.progressStatus}>{children}</output>
);
