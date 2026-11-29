import { useComposedRefs } from "@radix-ui/react-compose-refs";
import { Root, Trigger } from "@radix-ui/react-popover";
import { useControllableState } from "@radix-ui/react-use-controllable-state";
import { ChevronDown } from "lucide-react";
import {
  createContext,
  use,
  useId,
  useLayoutEffect,
  useMemo,
  useCallback,
  useState,
  useSyncExternalStore,
} from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";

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

export const optionContent = new WeakMap<HTMLOptionElement, ReactNode>();

const readOptions = (select: HTMLSelectElement): SelectChoice[] => {
  const groups = new Map<Element, SelectChoiceGroup>();
  const choices: SelectChoice[] = [];
  let separated = false;
  for (const option of select.options) {
    if (option.dataset.selectSeparator !== undefined) {
      separated = true;
      continue;
    }
    if (option.value) {
      const parent = option.parentElement;
      let group = parent && groups.get(parent);
      if (parent?.tagName === "OPTGROUP" && !group) {
        group = {
          id: option.value,
          label: parent.getAttribute("label") ?? "",
          separated,
        };
        groups.set(parent, group);
      } else if (separated && !group) {
        group = { id: option.value, label: "", separated: true };
      }
      choices.push({
        content: optionContent.get(option) ?? option.label,
        disabled: option.disabled,
        label: option.label,
        value: option.value,
        ...(group && { group }),
      });
      separated = false;
    }
  }
  return choices;
};

type AdaptiveState = Pick<
  SelectProps,
  "dir" | "name" | "form" | "autoComplete" | "disabled" | "required"
> & {
  mobile: boolean;
  control: HTMLSelectElement | null;
  bindControl: (element: HTMLSelectElement | null) => void;
  anchor: HTMLButtonElement | null;
  bindAnchor: (element: HTMLButtonElement | null) => void;
  choices: SelectChoice[];
  refreshOptions: (option: HTMLOptionElement) => void;
  value: string;
  setValue: (value: string) => void;
  setOpen: (open: boolean) => void;
  filterLabel: string;
  emptyLabel: string;
};
export const AdaptiveSelectContext = createContext<AdaptiveState | null>(null);
const NativePlaceholder = createContext(false);
const pendingCollections = new WeakSet<HTMLSelectElement>();

const syncSelection = (control: HTMLSelectElement, value: string) => {
  control.value = value;
  if (control.selectedIndex < 0) {
    control.selectedIndex = 0;
  }
};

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
  const [control, setControl] = useState<HTMLSelectElement | null>(null);
  const [choices, setChoices] = useState<SelectChoice[]>([]);
  const refreshOptions = useCallback((option: HTMLOptionElement) => {
    const select = option.closest("select");
    if (select?.hidden && !pendingCollections.has(select)) {
      pendingCollections.add(select);
      queueMicrotask(() => {
        pendingCollections.delete(select);
        if (select.isConnected && select.hidden) {
          setChoices(readOptions(select));
        }
      });
    }
  }, []);
  useLayoutEffect(() => {
    if (!control) {
      return;
    }
    const sync = () => {
      if (!mobile) {
        setChoices(readOptions(control));
      }
      // Options arrive through the content portal, after the form control mounts.
      syncSelection(control, value);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(control, {
      attributeFilter: ["value", "disabled", "label"],
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [control, mobile, value]);
  const context = useMemo(
    () => ({
      ...field,
      anchor,
      bindAnchor: setAnchor,
      bindControl: setControl,
      choices,
      control,
      emptyLabel,
      filterLabel,
      mobile,
      refreshOptions,
      setOpen,
      setValue,
      value,
    }),
    [
      field,
      anchor,
      choices,
      control,
      emptyLabel,
      filterLabel,
      mobile,
      refreshOptions,
      setOpen,
      setValue,
      value,
    ]
  );
  return (
    <AdaptiveSelectContext value={context}>
      <Root
        open={!mobile && !field.disabled && expanded}
        onOpenChange={setOpen}
      >
        {children}
      </Root>
    </AdaptiveSelectContext>
  );
};

export const AdaptiveSelectValue = ({
  placeholder,
  children,
}: {
  placeholder?: ReactNode;
  children?: ReactNode;
}) => {
  const state = use(AdaptiveSelectContext);
  const native = use(NativePlaceholder);
  if (native) {
    return typeof placeholder === "string" ? placeholder : null;
  }
  return (
    <span>
      {children ??
        state?.choices.find((choice) => choice.value === state.value)
          ?.content ??
        placeholder}
    </span>
  );
};

export const AdaptiveSelectTrigger = ({
  children,
  ref,
  disabled,
  id,
  className,
  ...props
}: ComponentPropsWithRef<"button"> & { state: AdaptiveState }) => {
  const { state, ...button } = props;
  const {
    mobile,
    value,
    bindAnchor,
    bindControl,
    anchor,
    name,
    form,
    dir,
    autoComplete,
    required,
    setValue,
    setOpen,
  } = state;
  const generatedId = useId();
  const buttonRef = useComposedRefs(ref, bindAnchor);
  const nativeRef = useComposedRefs(
    bindControl,
    mobile ? (ref as ComponentPropsWithRef<"select">["ref"]) : undefined
  );
  const unavailable = disabled || state.disabled;
  const classes = [styles.trigger, className].filter(Boolean).join(" ");
  const native = (
    <select
      ref={nativeRef}
      name={name}
      form={form}
      dir={dir}
      autoComplete={autoComplete}
      required={required}
      disabled={unavailable}
      data-disabled={unavailable ? "" : undefined}
      hidden={!mobile}
      id={mobile ? (id ?? generatedId) : undefined}
      className={mobile ? `${classes} ${styles.native}` : undefined}
      value={value}
      aria-label={button["aria-label"]}
      aria-labelledby={button["aria-labelledby"]}
      aria-describedby={button["aria-describedby"]}
      aria-invalid={button["aria-invalid"]}
      autoFocus={mobile && button.autoFocus}
      tabIndex={mobile ? button.tabIndex : -1}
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
    </select>
  );
  return mobile ? (
    native
  ) : (
    <>
      {/* The select-only trigger opens a dialog containing an editable combobox. */}
      <Trigger
        {...button}
        ref={buttonRef}
        id={id ?? generatedId}
        dir={dir}
        className={classes}
        disabled={unavailable}
        aria-required={required || undefined}
        data-bezny-hint-action="click"
        data-placeholder={value ? undefined : ""}
        data-disabled={unavailable ? "" : undefined}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/role-has-required-aria-props -- Radix supplies aria-expanded and aria-controls on its trigger.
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
      {native}
    </>
  );
};
