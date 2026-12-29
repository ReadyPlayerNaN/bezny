import { Content, Overlay, Portal, Root } from "@radix-ui/react-dialog";
import type { ComponentProps } from "react";

import dialogStyles from "./dialog.module.scss";
import styles from "./drawer.module.scss";

export {
  Trigger as DrawerTrigger,
  Close as DrawerClose,
} from "@radix-ui/react-dialog";
export {
  DialogTitle as DrawerTitle,
  DialogDescription as DrawerDescription,
} from "./dialog.js";

export type DrawerProps = Omit<ComponentProps<typeof Root>, "modal">;
export const Drawer = (props: DrawerProps) => <Root {...props} modal />;

export type DrawerSide = "left" | "right" | "top" | "bottom";

export type DrawerContentProps = Omit<
  ComponentProps<typeof Content>,
  "forceMount"
> & {
  container?: ComponentProps<typeof Portal>["container"];
  side?: DrawerSide;
};

export const DrawerContent = ({
  className,
  container,
  side = "right",
  ...props
}: DrawerContentProps) => (
  <Portal {...(container ? { container } : {})}>
    <Overlay className={dialogStyles.overlay} />
    <Content
      {...props}
      className={[styles.panel, className].filter(Boolean).join(" ")}
      data-side={side}
    />
  </Portal>
);
