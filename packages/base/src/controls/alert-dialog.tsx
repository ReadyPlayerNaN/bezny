import {
  Content,
  Overlay,
  Portal,
  Title,
  Description,
} from "@radix-ui/react-alert-dialog";
import type { ComponentPropsWithRef } from "react";

import styles from "./dialog.module.scss";

export {
  Root as AlertDialog,
  Trigger as AlertDialogTrigger,
  Action as AlertDialogAction,
  Cancel as AlertDialogCancel,
} from "@radix-ui/react-alert-dialog";
export type AlertDialogContentProps = Omit<
  ComponentPropsWithRef<typeof Content>,
  "forceMount"
> & {
  container?: ComponentPropsWithRef<typeof Portal>["container"];
  /** @deprecated The styled dialog manages presence; closed modals cannot be force-mounted. */
  forceMount?: true;
};
export const AlertDialogContent = ({
  className,
  container,
  forceMount: _forceMount,
  ...props
}: AlertDialogContentProps) => (
  <Portal {...(container ? { container } : {})}>
    <Overlay className={styles.overlay} />
    <Content
      {...props}
      className={[styles.content, className].filter(Boolean).join(" ")}
    />
  </Portal>
);
export const AlertDialogTitle = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Title>) => (
  <Title
    {...props}
    className={[styles.title, className].filter(Boolean).join(" ")}
  />
);
export const AlertDialogDescription = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Description>) => (
  <Description
    {...props}
    className={[styles.description, className].filter(Boolean).join(" ")}
  />
);
