import {
  Content as PopoverContent,
  Portal as PopoverPortal,
} from "@radix-ui/react-popover";
import {
  Root,
  Group,
  Value,
  Trigger,
  Icon as SelectIcon,
  Portal,
  Content,
  Viewport,
  Item,
  ItemText,
  ItemIndicator,
  Label,
  Separator,
  ScrollUpButton,
  ScrollDownButton,
} from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import {
  createContext,
  use,
  useCallback,
  useId,
  useLayoutEffect,
  useState,
} from "react";
import type { ComponentPropsWithRef } from "react";
import { createPortal } from "react-dom";

import { Icon } from "../content/icon.js";
import {
  AdaptiveSelect,
  AdaptiveSelectContext,
  AdaptiveSelectTrigger,
  AdaptiveSelectValue,
  optionContent,
} from "./adaptive-select.js";
import { SelectFilter } from "./select-filter.js";

import styles from "./select.module.scss";

const GroupLabelContext = createContext<((label: string) => void) | null>(null);

export const SelectValue = (props: ComponentPropsWithRef<typeof Value>) =>
  use(AdaptiveSelectContext) ? (
    <AdaptiveSelectValue {...props} />
  ) : (
    <Value {...props} />
  );

const AdaptiveGroup = ({ children }: ComponentPropsWithRef<typeof Group>) => {
  const [label, setLabel] = useState("");
  return (
    <optgroup label={label}>
      <GroupLabelContext value={setLabel}>{children}</GroupLabelContext>
    </optgroup>
  );
};

export const SelectGroup = (props: ComponentPropsWithRef<typeof Group>) =>
  use(AdaptiveSelectContext) ? (
    <AdaptiveGroup {...props} />
  ) : (
    <Group {...props} />
  );
export type SelectProps = ComponentPropsWithRef<typeof Root> & {
  /** Use the original compound Radix Select instead of the adaptive picker. */
  adaptive?: boolean;
  filterLabel?: string;
  emptyLabel?: string;
};
const RadixSelectTrigger = ({
  children,
  className,
  id,
  ...props
}: ComponentPropsWithRef<typeof Trigger>) => {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  return (
    <Trigger
      {...props}
      id={triggerId}
      className={[styles.trigger, className].filter(Boolean).join(" ")}
    >
      {children}
      <SelectIcon>
        <Icon
          icon={ChevronDown}
          aria-labelledby={props["aria-labelledby"] ?? triggerId}
          aria-hidden="true"
          className={styles.icon}
        />
      </SelectIcon>
    </Trigger>
  );
};
export const SelectTrigger = (props: ComponentPropsWithRef<typeof Trigger>) => {
  const state = use(AdaptiveSelectContext);
  return state ? (
    <AdaptiveSelectTrigger {...props} state={state} />
  ) : (
    <RadixSelectTrigger {...props} />
  );
};

export type SelectContentProps = Omit<
  ComponentPropsWithRef<typeof Content>,
  "asChild"
> & { container?: ComponentPropsWithRef<typeof Portal>["container"] };
const RadixSelectContent = ({
  children,
  className,
  container,
  position = "popper",
  ...props
}: SelectContentProps) => (
  <Portal
    {...(container ? { container } : {})}
    {...(props.forceMount ? { forceMount: true as const } : {})}
  >
    <Content
      {...props}
      position={position}
      className={[styles.content, className].filter(Boolean).join(" ")}
    >
      <ScrollUpButton className={styles.scroll}>
        <Icon icon={ChevronUp} aria-label="Scroll up" className={styles.icon} />
      </ScrollUpButton>
      <Viewport className={styles.viewport}>{children}</Viewport>
      <ScrollDownButton className={styles.scroll}>
        <Icon
          icon={ChevronDown}
          aria-label="Scroll down"
          className={styles.icon}
        />
      </ScrollDownButton>
    </Content>
  </Portal>
);
const AdaptiveSelectPanel = ({
  container,
  className,
  position: _position,
  forceMount: _forceMount,
  onPointerDownOutside,
  onEscapeKeyDown,
  ...props
}: SelectContentProps) => {
  const state = use(AdaptiveSelectContext);
  if (!state) {
    return null;
  }
  const host =
    container === undefined
      ? state.anchor?.closest<HTMLElement>(".bezny-light, .bezny-dark")
      : container;
  return (
    <PopoverPortal container={host}>
      <PopoverContent
        align="start"
        {...props}
        {...(onPointerDownOutside && { onPointerDownOutside })}
        {...(onEscapeKeyDown && { onEscapeKeyDown })}
        aria-label={state.filterLabel}
        dir={state.dir}
        className={[styles.content, styles.filterPanel, className]
          .filter(Boolean)
          .join(" ")}
      >
        <SelectFilter
          choices={state.choices}
          value={state.value}
          filterLabel={state.filterLabel}
          emptyLabel={state.emptyLabel}
          onChoose={(value) => {
            state.setValue(value);
            state.setOpen(false);
          }}
        />
      </PopoverContent>
    </PopoverPortal>
  );
};

export const SelectContent = ({ children, ...props }: SelectContentProps) => {
  const state = use(AdaptiveSelectContext);
  if (!state) {
    return <RadixSelectContent {...props}>{children}</RadixSelectContent>;
  }
  return (
    <>
      {state.control && createPortal(children, state.control)}
      {!state.mobile && <AdaptiveSelectPanel {...props} />}
    </>
  );
};

const RadixSelectItem = ({
  children,
  className,
  ...props
}: Omit<ComponentPropsWithRef<typeof Item>, "asChild">) => {
  const labelId = useId();
  return (
    <Item
      {...props}
      className={[styles.item, className].filter(Boolean).join(" ")}
    >
      <ItemIndicator>
        <Icon
          icon={Check}
          aria-labelledby={labelId}
          aria-hidden="true"
          className={styles.icon}
        />
      </ItemIndicator>
      <ItemText id={labelId}>{children}</ItemText>
    </Item>
  );
};
type SelectItemProps = Omit<ComponentPropsWithRef<typeof Item>, "asChild">;
const AdaptiveItem = ({
  value,
  disabled,
  textValue,
  children,
}: SelectItemProps) => {
  const refreshOptions = use(AdaptiveSelectContext)?.refreshOptions;
  const bind = useCallback(
    (option: HTMLOptionElement | null) => {
      if (option) {
        optionContent.set(option, children);
        refreshOptions?.(option);
      }
    },
    [children, refreshOptions]
  );
  return (
    <option ref={bind} value={value} disabled={disabled}>
      {textValue ?? children}
    </option>
  );
};

export const SelectItem = (props: SelectItemProps) =>
  use(AdaptiveSelectContext) ? (
    <AdaptiveItem {...props} />
  ) : (
    <RadixSelectItem {...props} />
  );

const AdaptiveLabel = ({ children }: ComponentPropsWithRef<typeof Label>) => {
  const setLabel = use(GroupLabelContext);
  useLayoutEffect(() => {
    setLabel?.(
      typeof children === "string" || typeof children === "number"
        ? String(children)
        : ""
    );
    return () => setLabel?.("");
  }, [children, setLabel]);
  return null;
};

const RadixSelectLabel = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Label>) => (
  <Label
    {...props}
    className={[styles.label, className].filter(Boolean).join(" ")}
  />
);
export const SelectLabel = (props: ComponentPropsWithRef<typeof Label>) =>
  use(AdaptiveSelectContext) ? (
    <AdaptiveLabel {...props} />
  ) : (
    <RadixSelectLabel {...props} />
  );

const RadixSelectSeparator = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Separator>) => (
  <Separator
    {...props}
    className={[styles.separator, className].filter(Boolean).join(" ")}
  />
);

export const SelectSeparator = (
  props: ComponentPropsWithRef<typeof Separator>
) => {
  const state = use(AdaptiveSelectContext);
  if (!state) {
    return <RadixSelectSeparator {...props} />;
  }
  return state.mobile ? null : (
    <option
      hidden
      disabled
      value=""
      data-select-separator=""
      aria-label="Separator"
    />
  );
};

export const Select = ({
  adaptive = true,
  children,
  filterLabel,
  emptyLabel,
  ...props
}: SelectProps) =>
  adaptive ? (
    <AdaptiveSelect
      {...props}
      {...(filterLabel !== undefined && { filterLabel })}
      {...(emptyLabel !== undefined && { emptyLabel })}
    >
      {children}
    </AdaptiveSelect>
  ) : (
    <AdaptiveSelectContext value={null}>
      <Root {...props}>{children}</Root>
    </AdaptiveSelectContext>
  );
