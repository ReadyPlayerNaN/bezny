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
import { use, useId } from "react";
import type { ComponentPropsWithRef } from "react";

import { Icon } from "../content/icon.js";
import {
  AdaptiveSelect,
  AdaptiveSelectContext,
  AdaptiveSelectTrigger,
  AdaptiveSelectValue,
  SelectOptionGroup,
  SelectOptionCollection,
  SelectOptionEntry,
  useSelectChoices,
} from "./adaptive-select.js";
import { SelectFilter } from "./select-filter.js";

import styles from "./select.module.scss";

export const SelectValue = (props: ComponentPropsWithRef<typeof Value>) =>
  use(AdaptiveSelectContext) ? (
    <AdaptiveSelectValue {...props} />
  ) : (
    <Value {...props} />
  );

export const SelectGroup = (props: ComponentPropsWithRef<typeof Group>) => {
  const id = useId();
  return use(AdaptiveSelectContext) ? (
    <SelectOptionGroup value={id}>{props.children}</SelectOptionGroup>
  ) : (
    <Group {...props} />
  );
};
export type SelectProps = ComponentPropsWithRef<typeof Root> & {
  /** Use the original compound Radix Select instead of the adaptive picker. */
  adaptive?: boolean;
  filterLabel?: string;
  emptyLabel?: string;
};
export const SelectTrigger = (props: ComponentPropsWithRef<typeof Trigger>) => {
  const state = use(AdaptiveSelectContext);
  const generatedId = useId();
  if (state) {
    return (
      <AdaptiveSelectTrigger
        {...props}
        id={props.id ?? generatedId}
        state={state}
      />
    );
  }
  const { children, className, id: triggerId = generatedId, ...button } = props;
  return (
    <Trigger
      {...button}
      id={triggerId}
      className={[styles.trigger, className].filter(Boolean).join(" ")}
    >
      {children}
      <SelectIcon>
        <Icon
          icon={ChevronDown}
          aria-labelledby={button["aria-labelledby"] ?? triggerId}
          aria-hidden="true"
          className={styles.icon}
        />
      </SelectIcon>
    </Trigger>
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
  const choices = useSelectChoices();
  if (!state || state.mobile) {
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
        dir={state.field.dir}
        className={[styles.content, styles.filterPanel, className]
          .filter(Boolean)
          .join(" ")}
      >
        <SelectFilter
          choices={choices}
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
      <SelectOptionCollection>{children}</SelectOptionCollection>
      <AdaptiveSelectPanel {...props} />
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
export const SelectItem = (props: SelectItemProps) => {
  const group = use(SelectOptionGroup);
  if (!use(AdaptiveSelectContext)) {
    return <RadixSelectItem {...props} />;
  }
  const { value, disabled, textValue, children } = props;
  return (
    <SelectOptionEntry
      kind="item"
      value={value}
      disabled={disabled}
      textValue={textValue}
      content={children}
      group={group}
    >
      {textValue ?? children}
    </SelectOptionEntry>
  );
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
export const SelectLabel = (props: ComponentPropsWithRef<typeof Label>) => {
  const group = use(SelectOptionGroup);
  if (!use(AdaptiveSelectContext)) {
    return <RadixSelectLabel {...props} />;
  }
  return (
    group && (
      <SelectOptionEntry kind="label" group={group}>
        {props.children}
      </SelectOptionEntry>
    )
  );
};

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
  return <SelectOptionEntry kind="separator" />;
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
