import {
  Root,
  Group as SelectGroup,
  Value as SelectValue,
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
import { Children, Fragment, isValidElement, useId } from "react";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

import { Icon } from "../content/icon.js";
import { AdaptiveSelect } from "./adaptive-select.js";
import type { SelectChoice, SelectChoiceGroup } from "./select-filter.js";

import styles from "./select.module.scss";

export {
  Value as SelectValue,
  Group as SelectGroup,
} from "@radix-ui/react-select";
export type SelectProps = ComponentPropsWithRef<typeof Root> & {
  /** Use the original compound Radix Select instead of the adaptive picker. */
  adaptive?: boolean;
  filterLabel?: string;
  emptyLabel?: string;
};
export const SelectTrigger = ({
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
export type SelectContentProps = Omit<
  ComponentPropsWithRef<typeof Content>,
  "asChild"
> & { container?: ComponentPropsWithRef<typeof Portal>["container"] };
export const SelectContent = ({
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
export const SelectItem = ({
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
export const SelectLabel = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Label>) => (
  <Label
    {...props}
    className={[styles.label, className].filter(Boolean).join(" ")}
  />
);
export const SelectSeparator = ({
  className,
  ...props
}: ComponentPropsWithRef<typeof Separator>) => (
  <Separator
    {...props}
    className={[styles.separator, className].filter(Boolean).join(" ")}
  />
);

type SelectItemProps = ComponentPropsWithRef<typeof SelectItem>;
const elements = (children: ReactNode): ReactNode[] =>
  // oxlint-disable-next-line react/no-react-children -- Normalize the public compound slots, including mapped option arrays.
  Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? elements(child.props.children)
      : [child]
  );
const textOf = (node: ReactNode): string =>
  elements(node)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") {
        return String(child);
      }
      return isValidElement<{ children?: ReactNode }>(child)
        ? textOf(child.props.children)
        : "";
    })
    .join("");
const readItems = (
  nodes: readonly ReactNode[],
  group?: SelectChoiceGroup
): SelectChoice[] | undefined => {
  const choices: SelectChoice[] = [];
  for (const child of nodes) {
    if (!isValidElement<SelectItemProps>(child) || child.type !== SelectItem) {
      return;
    }
    const { value, textValue, children: content, disabled } = child.props;
    choices.push({
      content,
      disabled: Boolean(disabled),
      label: textValue ?? textOf(content),
      value,
      ...(group && { group }),
    });
  }
  return choices;
};

const isGroupLabel = (
  node: ReactNode
): node is ReactElement<ComponentPropsWithRef<typeof SelectLabel>> =>
  isValidElement(node) && node.type === SelectLabel;

const readChoices = (children: ReactNode): SelectChoice[] | undefined => {
  const choices: SelectChoice[] = [];
  let section: SelectChoiceGroup | undefined;
  for (const [index, child] of elements(children).entries()) {
    if (isValidElement(child) && child.type === SelectSeparator) {
      section = { id: `separator-${index}`, label: "", separated: true };
      continue;
    }
    if (
      isValidElement<{ children?: ReactNode }>(child) &&
      child.type === SelectGroup
    ) {
      const nodes = elements(child.props.children);
      const label = nodes.find(isGroupLabel);
      const group = {
        id: `group-${index}`,
        label: textOf(label?.props.children),
        separated: Boolean(section?.separated),
      };
      const items = readItems(
        nodes.filter((node) => node !== label),
        group
      );
      if (!items) {
        return;
      }
      choices.push(...items);
      section = undefined;
      continue;
    }
    const items = readItems([child], section);
    if (!items) {
      return;
    }
    choices.push(...items);
  }
  return choices;
};

export const Select = ({
  adaptive = true,
  children,
  filterLabel,
  emptyLabel,
  ...props
}: SelectProps) => {
  const parts = elements(children);
  const trigger = parts.find(
    (part): part is ReactElement<ComponentPropsWithRef<typeof SelectTrigger>> =>
      isValidElement<ComponentPropsWithRef<typeof SelectTrigger>>(part) &&
      part.type === SelectTrigger
  );
  const content = parts.find(
    (part): part is ReactElement<SelectContentProps> =>
      isValidElement<SelectContentProps>(part) && part.type === SelectContent
  );
  if (
    !adaptive ||
    parts.length !== 2 ||
    !trigger ||
    !content ||
    trigger.props.asChild ||
    content.props.position === "item-aligned" ||
    content.props.forceMount
  ) {
    return <Root {...props}>{children}</Root>;
  }
  const choices = readChoices(content.props.children);
  if (!choices) {
    return <Root {...props}>{children}</Root>;
  }
  const { children: triggerChildren, ...triggerProps } = trigger.props;
  const {
    children: _options,
    container,
    position: _position,
    forceMount: _forceMount,
    onPointerDownOutside,
    onEscapeKeyDown,
    ...popoverProps
  } = content.props;
  const value =
    isValidElement<{ placeholder?: ReactNode }>(triggerChildren) &&
    triggerChildren.type === SelectValue
      ? triggerChildren.props.placeholder
      : triggerChildren;
  return (
    <AdaptiveSelect
      {...props}
      choices={choices}
      trigger={triggerProps}
      content={{
        align: "start",
        ...popoverProps,
        ...(onPointerDownOutside && { onPointerDownOutside }),
        ...(onEscapeKeyDown && { onEscapeKeyDown }),
      }}
      container={container}
      placeholder={value}
      {...(filterLabel !== undefined && { filterLabel })}
      {...(emptyLabel !== undefined && { emptyLabel })}
    />
  );
};
