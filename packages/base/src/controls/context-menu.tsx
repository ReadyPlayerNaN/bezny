import { useComposedRefs } from "@radix-ui/react-compose-refs";
import {
  Root,
  Trigger,
  Portal,
  Content,
  Item,
  CheckboxItem,
  RadioItem,
  ItemIndicator,
  SubTrigger,
  SubContent,
  Label,
  Separator,
} from "@radix-ui/react-context-menu";
import { Check, Minus, ChevronRight } from "lucide-react";
import { createContext, useContext, useId, useState } from "react";
import type { ComponentPropsWithRef } from "react";

import { Icon } from "../content/icon.js";
import { useInheritedDirection } from "../layout/use-inherited-direction.js";

import styles from "./context-menu.module.scss";

export {
  Group as ContextMenuGroup,
  RadioGroup as ContextMenuRadioGroup,
  Sub as ContextMenuSub,
} from "@radix-ui/react-context-menu";
const ContextMenuTriggerRef = createContext<
  ((node: HTMLElement | null) => void) | null
>(null);
type ContextMenuPortalTarget = ComponentPropsWithRef<
  typeof Portal
>["container"];
const ContextMenuPortalScope = createContext<ContextMenuPortalTarget>(null);

export const ContextMenu = ({
  dir,
  ...props
}: ComponentPropsWithRef<typeof Root>) => {
  const [trigger, setTrigger] = useState<HTMLElement | null>(null);
  const { direction, directionRef } = useInheritedDirection(dir);
  const triggerRef = useComposedRefs(setTrigger, directionRef);
  const scope =
    trigger?.closest<HTMLElement>(".bezny-light, .bezny-dark") ?? null;
  return (
    <ContextMenuTriggerRef value={triggerRef}>
      <ContextMenuPortalScope value={scope}>
        <Root {...props} dir={direction} />
      </ContextMenuPortalScope>
    </ContextMenuTriggerRef>
  );
};

export type ContextMenuTriggerProps = ComponentPropsWithRef<typeof Trigger>;
export const ContextMenuTrigger = ({
  onKeyDown,
  disabled = false,
  tabIndex = 0,
  ref,
  ...props
}: ContextMenuTriggerProps) => {
  const triggerRef = useContext(ContextMenuTriggerRef);
  const composedRef = useComposedRefs(ref, triggerRef ?? undefined);
  return (
    <Trigger
      {...props}
      ref={composedRef}
      disabled={disabled}
      tabIndex={tabIndex}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          disabled ||
          !(
            event.key === "ContextMenu" ||
            (event.shiftKey && event.key === "F10")
          )
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: bounds.left + bounds.width / 2,
            clientY: bounds.top + bounds.height / 2,
          })
        );
      }}
    />
  );
};
interface PortalContainer {
  container?: ComponentPropsWithRef<typeof Portal>["container"];
}
export type ContextMenuContentProps = ComponentPropsWithRef<typeof Content> &
  PortalContainer;
export const ContextMenuContent = ({
  container,
  className,
  ...props
}: ContextMenuContentProps) => {
  const scope = useContext(ContextMenuPortalScope);
  const target = container === undefined ? scope : container;
  return (
    <ContextMenuPortalScope value={target}>
      <Portal
        {...(target ? { container: target } : {})}
        {...(props.forceMount ? { forceMount: true as const } : {})}
      >
        <Content
          {...props}
          className={[styles.content, className].filter(Boolean).join(" ")}
        />
      </Portal>
    </ContextMenuPortalScope>
  );
};
export const ContextMenuSubContent = ({
  container,
  className,
  ...props
}: ComponentPropsWithRef<typeof SubContent> & PortalContainer) => {
  const scope = useContext(ContextMenuPortalScope);
  const target = container === undefined ? scope : container;
  return (
    <ContextMenuPortalScope value={target}>
      <Portal
        {...(target ? { container: target } : {})}
        {...(props.forceMount ? { forceMount: true as const } : {})}
      >
        <SubContent
          {...props}
          className={[styles.content, className].filter(Boolean).join(" ")}
        />
      </Portal>
    </ContextMenuPortalScope>
  );
};
export type ContextMenuItemProps = ComponentPropsWithRef<typeof Item> & {
  tone?: "critical" | "secondary";
};
export const ContextMenuItem = ({
  className,
  tone,
  ...props
}: ContextMenuItemProps) => (
  <Item
    {...props}
    data-tone={tone}
    className={[styles.item, className].filter(Boolean).join(" ")}
  />
);
export const ContextMenuCheckboxItem = ({
  children,
  className,
  ...props
}: Omit<ComponentPropsWithRef<typeof CheckboxItem>, "asChild">) => {
  const labelId = useId();
  return (
    <CheckboxItem
      {...props}
      className={[styles.item, styles.selectionItem, className]
        .filter(Boolean)
        .join(" ")}
    >
      <ItemIndicator className={styles.indicator}>
        <Icon
          icon={props.checked === "indeterminate" ? Minus : Check}
          aria-labelledby={labelId}
          aria-hidden="true"
          className={styles.icon}
        />
      </ItemIndicator>
      <span id={labelId}>{children}</span>
    </CheckboxItem>
  );
};
export const ContextMenuRadioItem = ({
  children,
  className,
  ...props
}: Omit<ComponentPropsWithRef<typeof RadioItem>, "asChild">) => {
  const labelId = useId();
  return (
    <RadioItem
      {...props}
      className={[styles.item, styles.selectionItem, className]
        .filter(Boolean)
        .join(" ")}
    >
      <ItemIndicator className={styles.indicator}>
        <Icon
          icon={Check}
          aria-labelledby={labelId}
          aria-hidden="true"
          className={styles.icon}
        />
      </ItemIndicator>
      <span id={labelId}>{children}</span>
    </RadioItem>
  );
};
export const ContextMenuSubTrigger = ({
  children,
  className,
  ...props
}: Omit<ComponentPropsWithRef<typeof SubTrigger>, "asChild">) => {
  const labelId = useId();
  return (
    <SubTrigger
      {...props}
      className={[styles.item, className].filter(Boolean).join(" ")}
    >
      <span id={labelId}>{children}</span>
      <Icon
        icon={ChevronRight}
        aria-labelledby={labelId}
        aria-hidden="true"
        className={[styles.icon, styles.chevron].join(" ")}
      />
    </SubTrigger>
  );
};
export const ContextMenuLabel = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Label>) => (
  <Label
    {...props}
    className={[styles.label, className].filter(Boolean).join(" ")}
  />
);
export const ContextMenuSeparator = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Separator>) => (
  <Separator
    {...props}
    className={[styles.separator, className].filter(Boolean).join(" ")}
  />
);
