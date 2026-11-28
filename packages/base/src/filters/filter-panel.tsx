import { useComposedRefs } from "@radix-ui/react-compose-refs";
import { Root, Trigger, Content, Portal } from "@radix-ui/react-popover";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import type { ComponentProps, ReactNode } from "react";

import { useInheritedDirection } from "../layout/use-inherited-direction.js";
import { FilterBadge } from "./filter-badge.js";

import styles from "./filter.module.scss";

export const FilterTriggerFallback = createContext<(() => void) | null>(null);

export interface FilterPanelProps {
  label: string;
  selected: boolean;
  autoOpen?: boolean;
  disabled?: boolean;
  container?: ComponentProps<typeof Portal>["container"];
  suppressReturnFocus?: boolean;
  triggerRef?: (node: HTMLButtonElement | null) => void;
  children: (close: () => void) => ReactNode;
}
export const FilterPanel = ({
  label,
  selected,
  autoOpen = false,
  disabled = false,
  container,
  suppressReturnFocus = false,
  triggerRef,
  children,
}: FilterPanelProps) => {
  const { direction, directionRef } = useInheritedDirection();
  const trigger = useRef<HTMLButtonElement>(null);
  const [themeScope, setThemeScope] = useState<HTMLElement | null>(null);
  const captureThemeScope = useCallback((node: HTMLButtonElement | null) => {
    setThemeScope(
      node?.closest<HTMLElement>(".bezny-light, .bezny-dark") ?? null
    );
  }, []);
  const ref = useComposedRefs(
    trigger,
    triggerRef,
    directionRef,
    captureThemeScope
  );
  const portalContainer = container === undefined ? themeScope : container;
  const focusFallback = useContext(FilterTriggerFallback);
  const [open, setOpen] = useState(autoOpen);
  const [wasAutoOpen, setWasAutoOpen] = useState(autoOpen);
  if (autoOpen !== wasAutoOpen) {
    setWasAutoOpen(autoOpen);
    if (autoOpen) {
      setOpen(true);
    }
  }
  return (
    <Root open={open} onOpenChange={setOpen}>
      <Trigger asChild>
        <FilterBadge
          ref={ref}
          label={label}
          selected={selected}
          disabled={disabled}
        />
      </Trigger>
      <Portal {...(portalContainer ? { container: portalContainer } : {})}>
        <Content
          className={styles.panel}
          align="start"
          dir={direction}
          aria-label={`${label} filter`}
          onCloseAutoFocus={(event) => {
            if (suppressReturnFocus) {
              event.preventDefault();
            } else if (!trigger.current?.isConnected) {
              focusFallback?.();
            }
          }}
        >
          {children(() => setOpen(false))}
        </Content>
      </Portal>
    </Root>
  );
};
