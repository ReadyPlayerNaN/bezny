import { useState } from "react";

import { Button } from "./button.js";
import type { ButtonProps } from "./button.js";

import styles from "./action-group.module.scss";

export type CopyButtonProps = Pick<
  ButtonProps,
  | "children"
  | "disabled"
  | "variant"
  | "ref"
  | "id"
  | "className"
  | "aria-label"
> & {
  text: string;
  copiedLabel?: string;
  failedLabel?: string;
};

const CopyAction = ({
  text,
  copiedLabel = "Copied",
  failedLabel = "Could not copy. Select the text and copy it manually.",
  children = "Copy",
  disabled,
  variant = "secondary",
  ...props
}: CopyButtonProps) => {
  const [state, setState] = useState<"idle" | "busy" | "copied" | "failed">(
    "idle"
  );
  const copy = async () => {
    setState("busy");
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <span className={styles.actions}>
      <Button
        {...props}
        type="button"
        variant={variant}
        loading={state === "busy"}
        focusableWhenLoading
        disabled={disabled || !text}
        onClick={copy}
      >
        {children}
      </Button>
      <output>{state === "copied" ? copiedLabel : null}</output>
      {state === "failed" && <span role="alert">{failedLabel}</span>}
    </span>
  );
};

// A pending clipboard write must not report success for a replacement value.
export const CopyButton = (props: CopyButtonProps) => (
  <CopyAction key={props.text} {...props} />
);
