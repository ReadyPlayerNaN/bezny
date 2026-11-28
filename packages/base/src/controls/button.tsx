/* oxlint-disable react/button-has-type, jsx-a11y/prefer-tag-over-role -- Native types are validated; polymorphic controls implement button semantics. */
import { useEffect, useRef } from "react";
import type {
  ButtonHTMLAttributes,
  ComponentPropsWithRef,
  ElementType,
  FocusEvent,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
} from "react";

import styles from "./button.module.scss";

export type ButtonVariant = "primary" | "secondary" | "critical";
export type ButtonSize = "normal" | "small";
type LegacyButtonType = "secondary" | "critical";

export interface ButtonOwnProps<C extends ElementType> {
  asComponent?: C;
  children?: ReactNode;
  disabled?: boolean;
  /** Keep the loading button focusable while blocking activation. */
  focusableWhenLoading?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  size?: ButtonSize;
  submit?: boolean;
  type?: ButtonHTMLAttributes<HTMLButtonElement>["type"] | LegacyButtonType;
  variant?: ButtonVariant;
}

export type ButtonProps<C extends ElementType = "button"> = ButtonOwnProps<C> &
  Omit<ComponentPropsWithRef<C>, keyof ButtonOwnProps<C> | "disabled">;

const buttonClassName = (parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(" ");

interface ButtonAppearance {
  className: string | undefined;
  disabled: boolean;
  fullWidth: boolean;
  loading: boolean;
  size: ButtonSize;
  variant: ButtonVariant;
}

const resolveButtonClasses = ({
  className,
  disabled,
  fullWidth,
  loading,
  size,
  variant,
}: ButtonAppearance) =>
  buttonClassName([
    styles.button,
    size === "small" && styles.small,
    variant === "secondary" && styles.secondary,
    variant === "critical" && styles.critical,
    fullWidth ? styles.fullWidth : styles.autoWidth,
    disabled && styles.disabled,
    loading && styles.loading,
    className,
  ]);

const resolveNativeButtonType = (
  type: ButtonOwnProps<"button">["type"],
  submit: boolean
): "button" | "submit" | "reset" => {
  if (submit) {
    return "submit";
  }
  if (type === "secondary" || type === "critical" || !type) {
    return "button";
  }
  return type;
};

const resolveButtonAvailability = (
  disabled: boolean,
  loading: boolean,
  focusableWhenLoading: boolean
) => {
  const isDisabled = disabled || loading;
  const isFocusableBusy = loading && focusableWhenLoading && !disabled;
  return {
    isDisabled,
    isFocusableBusy,
    isUnavailable: isDisabled && !isFocusableBusy,
  };
};

export const Button = <C extends ElementType = "button">({
  asComponent,
  children,
  className,
  disabled = false,
  focusableWhenLoading = false,
  fullWidth = false,
  loading = false,
  onBlur,
  onClick,
  onKeyDown,
  onKeyUp,
  size = "normal",
  submit = false,
  type,
  variant = "primary",
  ...props
}: ButtonProps<C>) => {
  const Component = (asComponent ?? "button") as ElementType;
  const isNativeButton = Component === "button";
  const { isDisabled, isFocusableBusy, isUnavailable } =
    resolveButtonAvailability(disabled, loading, focusableWhenLoading);
  const blocksKey = (key: string) =>
    isUnavailable || (isFocusableBusy && (key === "Enter" || key === " "));
  const spacePressed = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (isDisabled) {
      spacePressed.current = null;
    }
  }, [isDisabled]);
  const resolvedVariant =
    type === "secondary" || type === "critical" ? type : variant;
  const classes = resolveButtonClasses({
    className,
    disabled: isDisabled,
    fullWidth,
    loading,
    size,
    variant: resolvedVariant,
  });

  const handleClick = (event: MouseEvent<Element>) => {
    if (isDisabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const clickHandler = onClick as
      | ((event: MouseEvent<Element>) => void)
      | undefined;
    clickHandler?.(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (blocksKey(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const keyboardHandler = onKeyDown as
      | ((event: KeyboardEvent<HTMLElement>) => void)
      | undefined;
    keyboardHandler?.(event);
    if (
      !isNativeButton &&
      !event.defaultPrevented &&
      event.target === event.currentTarget
    ) {
      if (event.key === "Enter") {
        event.preventDefault();
        event.currentTarget.click();
      } else if (event.key === " ") {
        event.preventDefault();
        if (!event.repeat) {
          spacePressed.current = event.currentTarget;
        }
      }
    }
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLElement>) => {
    const activate =
      event.key === " " && spacePressed.current === event.currentTarget;
    if (event.key === " ") {
      spacePressed.current = null;
    }
    if (blocksKey(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const keyboardHandler = onKeyUp as
      | ((event: KeyboardEvent<HTMLElement>) => void)
      | undefined;
    keyboardHandler?.(event);
    if (
      activate &&
      !event.defaultPrevented &&
      event.target === event.currentTarget
    ) {
      event.preventDefault();
      event.currentTarget.click();
    }
  };

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    spacePressed.current = null;
    const blurHandler = onBlur as
      | ((event: FocusEvent<HTMLElement>) => void)
      | undefined;
    blurHandler?.(event);
  };

  const label = (
    <>
      <span className={styles.label}>{children}</span>
      {loading ? <span aria-hidden="true" className={styles.spinner} /> : null}
    </>
  );

  if (isNativeButton) {
    const nativeProps = props as ComponentPropsWithRef<"button">;
    const nativeType = resolveNativeButtonType(type, submit);
    return (
      <button
        {...nativeProps}
        type={nativeType}
        aria-busy={loading || undefined}
        aria-disabled={isFocusableBusy || nativeProps["aria-disabled"]}
        className={classes}
        disabled={isUnavailable}
        onBlur={onBlur as ComponentPropsWithRef<"button">["onBlur"]}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onKeyUp={onKeyUp as ComponentPropsWithRef<"button">["onKeyUp"]}
      >
        {label}
      </button>
    );
  }

  return (
    <Component
      {...props}
      aria-busy={loading || undefined}
      aria-disabled={isDisabled || undefined}
      className={classes}
      onBlur={handleBlur}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      role="button"
      tabIndex={
        isUnavailable ? -1 : ((props as { tabIndex?: number }).tabIndex ?? 0)
      }
    >
      {label}
    </Component>
  );
};

export const Submit = <C extends ElementType = "button">(
  props: ButtonProps<C>
) => <Button {...props} type="submit" />;
