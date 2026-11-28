import { useComposedRefs } from "@radix-ui/react-compose-refs";
import { Arrow, Content, Portal, Root, Trigger } from "@radix-ui/react-tooltip";
import { createContext, useContext, useMemo, useState } from "react";
import type { ComponentPropsWithRef } from "react";

import { useInheritedDirection } from "../layout/use-inherited-direction.js";

import styles from "./tooltip.module.scss";

export { Provider as TooltipProvider } from "@radix-ui/react-tooltip";

interface TooltipAnchor {
  container: HTMLElement | null;
  direction: "ltr" | "rtl";
}
const TooltipAnchorContext = createContext<TooltipAnchor | null>(null);
const TooltipTriggerRefContext = createContext<
  ((node: HTMLButtonElement | null) => void) | null
>(null);

export const Tooltip = (props: ComponentPropsWithRef<typeof Root>) => {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const { direction, directionRef } = useInheritedDirection();
  const triggerRef = useComposedRefs<HTMLButtonElement>(
    setAnchor,
    directionRef
  );
  const container =
    anchor?.closest<HTMLElement>(".bezny-light, .bezny-dark") ?? null;
  const scope = useMemo(
    () => ({ container, direction }),
    [container, direction]
  );
  return (
    <TooltipTriggerRefContext value={triggerRef}>
      <TooltipAnchorContext value={scope}>
        <Root {...props} />
      </TooltipAnchorContext>
    </TooltipTriggerRefContext>
  );
};

export const TooltipTrigger = ({
  ref,
  ...props
}: ComponentPropsWithRef<typeof Trigger>) => {
  const triggerRef = useContext(TooltipTriggerRefContext);
  const composedRef = useComposedRefs(ref, triggerRef ?? undefined);
  return <Trigger {...props} ref={composedRef} />;
};

export type TooltipContentProps = Omit<
  ComponentPropsWithRef<typeof Content>,
  "asChild"
> & { container?: ComponentPropsWithRef<typeof Portal>["container"] };
export const TooltipContent = ({
  children,
  className,
  container,
  dir,
  ...props
}: TooltipContentProps) => {
  const anchor = useContext(TooltipAnchorContext);
  const portalContainer =
    container === undefined ? anchor?.container : container;
  return (
    <Portal
      {...(portalContainer ? { container: portalContainer } : {})}
      {...(props.forceMount ? { forceMount: true as const } : {})}
    >
      <Content
        {...props}
        dir={dir ?? anchor?.direction}
        className={[styles.content, className].filter(Boolean).join(" ")}
      >
        {children}
        <Arrow className={styles.arrow} />
      </Content>
    </Portal>
  );
};
