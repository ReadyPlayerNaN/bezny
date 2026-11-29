import { unstable_createCollection } from "@radix-ui/react-collection";
import { useComposedRefs } from "@radix-ui/react-compose-refs";
import { Root, Trigger } from "@radix-ui/react-popover";
import { useControllableState } from "@radix-ui/react-use-controllable-state";
import { ChevronDown } from "lucide-react";
import {
  createContext,
  use,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";

import { groupSelectChoices } from "./select-filter.js";
import type { SelectChoice, SelectChoiceGroup } from "./select-filter.js";
import type { SelectProps } from "./select.js";

import styles from "./select.module.scss";

const touch = "(hover: none) and (pointer: coarse)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia?.(touch);
  media?.addEventListener("change", notify);
  return () => media?.removeEventListener("change", notify);
};
const isTouch = () => window.matchMedia?.(touch).matches ?? false;
const serverIsTouch = () => false;

type Entry =
  | {
      kind: "item";
      value: string;
      content: ReactNode;
      textValue?: string | undefined;
      disabled?: boolean | undefined;
      group?: string | null;
    }
  | { kind: "label"; group: string }
  | { kind: "separator" };
const [SelectOptions, { useCollection }] = unstable_createCollection<
  HTMLSpanElement,
  Entry
>("AdaptiveSelect");
export const SelectOptionGroup = createContext<string | null>(null);
export const SelectOptionCollection = ({
  children,
}: {
  children: ReactNode;
}) => (
  <SelectOptions.Slot scope={undefined}>
    <div hidden>{children}</div>
  </SelectOptions.Slot>
);
export const SelectOptionEntry = ({
  children,
  ...entry
}: Entry & { children?: ReactNode }) => (
  <SelectOptions.ItemSlot scope={undefined} {...entry}>
    <span>{children}</span>
  </SelectOptions.ItemSlot>
);

const collectChoices = (
  entries: Iterable<Entry & { element: HTMLElement }>
): SelectChoice[] => {
  const groups = new Map<string, SelectChoiceGroup>();
  const choices: SelectChoice[] = [];
  let section: SelectChoiceGroup | undefined;
  let separator = false;
  for (const entry of entries) {
    if (entry.kind === "label") {
      const label = entry.element.textContent ?? "";
      const existing = groups.get(entry.group);
      if (existing) {
        existing.label = label;
      } else {
        groups.set(entry.group, { id: entry.group, label, separated: false });
      }
    } else if (entry.kind === "separator") {
      separator = true;
    } else {
      const { group: id, value, content, disabled, element, textValue } = entry;
      if (separator) {
        section = { id: `section-${value}`, label: "", separated: true };
      }
      let group = section;
      if (id) {
        group = groups.get(id) ?? { id, label: "", separated: false };
        group.separated ||= separator;
        groups.set(id, group);
        section = undefined;
      }
      choices.push({
        content,
        disabled: Boolean(disabled),
        label: textValue ?? element.textContent ?? "",
        value,
        ...(group && { group }),
      });
      separator = false;
    }
  }
  return choices;
};

export const useSelectChoices = () => {
  // oxlint-disable-next-line unicorn/no-useless-undefined -- Radix requires an explicit collection scope argument.
  const entries = useCollection(undefined);
  return useMemo(() => collectChoices(entries.values()), [entries]);
};

type FormProps = Pick<
  SelectProps,
  "dir" | "name" | "form" | "autoComplete" | "disabled" | "required"
>;
interface AdaptiveState {
  field: FormProps;
  mobile: boolean;
  anchor: HTMLButtonElement | null;
  setAnchor: (element: HTMLButtonElement | null) => void;
  value: string;
  setValue: (value: string) => void;
  setOpen: (open: boolean) => void;
  filterLabel: string;
  emptyLabel: string;
}
export const AdaptiveSelectContext = createContext<AdaptiveState | null>(null);
const NativePlaceholder = createContext(false);

export const AdaptiveSelect = ({
  children,
  value: prop,
  defaultValue,
  onValueChange,
  open,
  defaultOpen,
  onOpenChange,
  filterLabel = "Filter options",
  emptyLabel = "No matching options",
  ...field
}: Omit<SelectProps, "adaptive">) => {
  const mobile = useSyncExternalStore(subscribe, isTouch, serverIsTouch);
  const [value, setValue] = useControllableState({
    defaultProp: defaultValue ?? "",
    prop,
    ...(onValueChange && { onChange: onValueChange }),
  });
  const [expanded, setOpen] = useControllableState({
    defaultProp: defaultOpen ?? false,
    prop: open,
    ...(onOpenChange && { onChange: onOpenChange }),
  });
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const state = useMemo(
    () => ({
      anchor,
      emptyLabel,
      field,
      filterLabel,
      mobile,
      setAnchor,
      setOpen,
      setValue,
      value,
    }),
    [field, mobile, anchor, value, setValue, setOpen, filterLabel, emptyLabel]
  );
  return (
    <AdaptiveSelectContext value={state}>
      <SelectOptions.Provider scope={undefined}>
        <Root
          open={!mobile && !field.disabled && expanded}
          onOpenChange={setOpen}
        >
          {children}
        </Root>
      </SelectOptions.Provider>
    </AdaptiveSelectContext>
  );
};

export const AdaptiveSelectValue = ({
  placeholder,
  children,
  ...props
}: ComponentPropsWithRef<"span"> & { placeholder?: ReactNode }) => {
  const state = use(AdaptiveSelectContext);
  const native = use(NativePlaceholder);
  const choices = useSelectChoices();
  if (native) {
    return typeof placeholder === "string" ? placeholder : null;
  }
  return (
    <span {...props}>
      {children ??
        choices.find(({ value }) => value === state?.value)?.content ??
        placeholder}
    </span>
  );
};

const nativeOptions = (choices: readonly SelectChoice[]) =>
  groupSelectChoices(choices).map(({ choices: items, group }) => {
    const options = items.map(({ value, label, disabled }) => (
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

export const AdaptiveSelectTrigger = ({
  children,
  ref,
  disabled,
  id,
  className,
  state,
  ...button
}: ComponentPropsWithRef<"button"> & { state: AdaptiveState; id: string }) => {
  const { field, mobile, value, anchor, setAnchor, setValue, setOpen } = state;
  const desktopRef = useComposedRefs(ref, setAnchor);
  const choices = useSelectChoices();
  const unavailable = disabled || field.disabled;
  const currentValue = choices.some((choice) => choice.value === value)
    ? value
    : "";
  const classes = [styles.trigger, className].filter(Boolean).join(" ");
  const native = (
    <select
      {...field}
      hidden={!mobile}
      value={currentValue}
      disabled={unavailable}
      data-disabled={unavailable || undefined}
      id={mobile ? id : undefined}
      className={mobile ? `${classes} ${styles.native}` : undefined}
      aria-label={button["aria-label"]}
      aria-labelledby={button["aria-labelledby"]}
      aria-describedby={button["aria-describedby"]}
      aria-invalid={button["aria-invalid"]}
      autoFocus={mobile && button.autoFocus}
      tabIndex={mobile ? button.tabIndex : -1}
      ref={mobile ? (ref as ComponentPropsWithRef<"select">["ref"]) : undefined}
      onBlur={
        mobile
          ? (button.onBlur as ComponentPropsWithRef<"select">["onBlur"])
          : undefined
      }
      onChange={(event) => setValue(event.currentTarget.value)}
      onInvalid={(event) => {
        if (!mobile) {
          event.preventDefault();
          anchor?.focus();
        }
      }}
    >
      <option value="" disabled>
        {mobile && <NativePlaceholder value>{children}</NativePlaceholder>}
      </option>
      {nativeOptions(choices)}
    </select>
  );
  return mobile ? (
    native
  ) : (
    <>
      <Trigger
        {...button}
        ref={desktopRef}
        id={id}
        dir={field.dir}
        className={classes}
        disabled={unavailable}
        aria-required={field.required || undefined}
        data-bezny-hint-action="click"
        data-placeholder={value ? undefined : ""}
        data-disabled={unavailable || undefined}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/role-has-required-aria-props -- Radix supplies the popup relationship on the desktop trigger.
        role="combobox"
        onKeyDown={(event) => {
          button.onKeyDown?.(event);
          if (
            !event.defaultPrevented &&
            (event.key === "ArrowDown" || event.key === "ArrowUp")
          ) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        {children}
        <ChevronDown aria-hidden="true" className={styles.icon} />
      </Trigger>
      {(field.name || field.required) && native}
    </>
  );
};
