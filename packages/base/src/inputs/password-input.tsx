import { useId, useState } from "react";

import { TextInput } from "./text-input.js";
import type { TextInputProps } from "./text-input.js";
import { ToggleInput } from "./toggle-input.js";

import styles from "../controls/action-group.module.scss";

export type PasswordInputProps = Omit<TextInputProps, "type"> & {
  visibilityLabel?: string;
};

export const PasswordInput = ({
  visibilityLabel = "Show password",
  id,
  disabled,
  ...props
}: PasswordInputProps) => {
  const generated = useId();
  const controlId = id ?? `${generated}-password`;
  const [visible, setVisible] = useState(false);
  return (
    <span className={styles.stack}>
      <TextInput
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...props}
        id={controlId}
        disabled={disabled}
        type={visible && !disabled ? "text" : "password"}
      />
      <label className={styles.visibility} htmlFor={generated}>
        <ToggleInput
          id={generated}
          aria-controls={controlId}
          checked={visible && !disabled}
          disabled={disabled}
          onCheckedChange={setVisible}
        />
        {visibilityLabel}
      </label>
    </span>
  );
};
