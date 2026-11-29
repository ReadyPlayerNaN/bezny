import { useComposedRefs } from "@radix-ui/react-compose-refs";
import { Content, Portal, Root, Trigger } from "@radix-ui/react-popover";
import { useControllableState } from "@radix-ui/react-use-controllable-state";
import { ChevronDown } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import type { ComponentProps, ComponentPropsWithRef, ReactNode } from "react";

import { groupSelectChoices, SelectFilter } from "./select-filter.js";
import type { SelectChoice } from "./select-filter.js";

import styles from "./select.module.scss";

const mobilePicker = "(hover: none) and (pointer: coarse)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia?.(mobilePicker);
  media?.addEventListener("change", notify);
  return () => media?.removeEventListener("change", notify);
};
const isMobile = () => window.matchMedia?.(mobilePicker).matches ?? false;
const serverIsMobile = () => false;

const renderNativeOptions = (choices: readonly SelectChoice[]) =>
  groupSelectChoices(choices).map(({ choices: sectionChoices, group }) => {
    const options = sectionChoices.map(({ value, disabled, label }) => (
      <option key={value} value={value} disabled={disabled}>
        {label}
      </option>
    ));
    return group?.label ? (
      <optgroup key={group.id} label={group.label}>
        {options}
      </optgroup>
    ) : (
      options
    );
  });

export interface AdaptiveSelectProps {
  choices: readonly SelectChoice[];
  trigger: ComponentPropsWithRef<"button">;
  content: ComponentProps<typeof Content>;
  container?: ComponentProps<typeof Portal>["container"];
  placeholder?: ReactNode;
  filterLabel?: string;
  emptyLabel?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  dir?: "ltr" | "rtl";
  name?: string;
  form?: string;
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
}

// oxlint-disable-next-line eslint/complexity -- Both presentations share one value, accessible naming, and form owner.
export const AdaptiveSelect = ({
  choices,
  trigger,
  content,
  placeholder,
  container,
  filterLabel = "Filter options",
  emptyLabel = "No matching options",
  value: controlledValue,
  defaultValue,
  onValueChange,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  disabled,
  required,
  dir,
  ...formProps
}: AdaptiveSelectProps) => {
  const mobile = useSyncExternalStore(subscribe, isMobile, serverIsMobile);
  const [value, setValue] = useControllableState({
    defaultProp: defaultValue ?? "",
    prop: controlledValue,
    ...(onValueChange && { onChange: onValueChange }),
  });
  const [open, setOpen] = useControllableState({
    defaultProp: defaultOpen ?? false,
    prop: controlledOpen,
    ...(onOpenChange && { onChange: onOpenChange }),
  });
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const id = useId();
  const {
    ref,
    className,
    id: triggerId = id,
    disabled: triggerDisabled,
    ...buttonProps
  } = trigger;
  const desktopRef = useComposedRefs(setAnchor, ref);
  const panelId = `${triggerId}-picker`;
  const unavailable = disabled || triggerDisabled;
  const chosen = choices.find((choice) => choice.value === value);
  const native = (
    <select
      {...formProps}
      dir={dir}
      id={mobile ? triggerId : undefined}
      className={
        mobile
          ? [styles.trigger, styles.native, className].filter(Boolean).join(" ")
          : undefined
      }
      hidden={!mobile}
      aria-label={buttonProps["aria-label"]}
      aria-labelledby={buttonProps["aria-labelledby"]}
      aria-describedby={buttonProps["aria-describedby"]}
      aria-invalid={buttonProps["aria-invalid"]}
      disabled={unavailable}
      data-disabled={unavailable ? "" : undefined}
      data-placeholder={chosen ? undefined : ""}
      tabIndex={mobile ? buttonProps.tabIndex : -1}
      autoFocus={mobile ? buttonProps.autoFocus : undefined}
      required={required}
      value={chosen ? value : ""}
      onChange={(event) => setValue(event.target.value)}
      onInvalid={(event) => {
        if (!mobile) {
          event.preventDefault();
          anchor?.focus();
        }
      }}
      // Existing compound trigger refs point at the active form control; the native picker is focusable on touch devices.
      ref={mobile ? (ref as ComponentPropsWithRef<"select">["ref"]) : undefined}
      onBlur={
        mobile
          ? (buttonProps.onBlur as ComponentProps<"select">["onBlur"])
          : undefined
      }
    >
      <option value="" disabled>
        {typeof placeholder === "string" ? placeholder : ""}
      </option>
      {renderNativeOptions(choices)}
    </select>
  );
  if (mobile) {
    return native;
  }
  const portalContainer =
    container === undefined
      ? anchor?.closest<HTMLElement>(".bezny-light, .bezny-dark")
      : container;
  return (
    <Root open={open && !unavailable} onOpenChange={setOpen}>
      <Trigger
        {...buttonProps}
        id={triggerId}
        type="button"
        dir={dir}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The desktop trigger opens a dialog containing an editable combobox.
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open && !unavailable}
        aria-controls={open ? panelId : undefined}
        aria-required={required || undefined}
        disabled={unavailable}
        data-bezny-hint-action="click"
        data-placeholder={value === "" ? "" : undefined}
        data-disabled={unavailable ? "" : undefined}
        className={[styles.trigger, className].filter(Boolean).join(" ")}
        ref={desktopRef}
        onKeyDown={(event) => {
          buttonProps.onKeyDown?.(event);
          if (
            !event.defaultPrevented &&
            (event.key === "ArrowDown" || event.key === "ArrowUp")
          ) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{chosen?.content ?? placeholder}</span>
        <ChevronDown aria-hidden="true" className={styles.icon} />
      </Trigger>
      {native}
      <Portal container={portalContainer}>
        <Content
          {...content}
          id={panelId}
          aria-label={filterLabel}
          dir={dir}
          className={[styles.content, styles.filterPanel, content.className]
            .filter(Boolean)
            .join(" ")}
        >
          <SelectFilter
            choices={choices}
            value={value}
            filterLabel={filterLabel}
            emptyLabel={emptyLabel}
            onChoose={(next) => {
              setValue(next);
              setOpen(false);
            }}
          />
        </Content>
      </Portal>
    </Root>
  );
};
