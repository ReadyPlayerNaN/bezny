import { useState } from "react";
import type { KeyboardEvent } from "react";

import { suggestionId } from "./autocomplete-suggestions.js";

export const imeKeyCode = 229;
export const isComposingKey = (event: KeyboardEvent<HTMLInputElement>) =>
  event.nativeEvent.isComposing || event.keyCode === imeKeyCode;

/** Owns keyboard movement and activation for editable listboxes. */
export const useActiveSuggestion = <T>(
  options: readonly T[],
  keyOf: (option: T) => string,
  disabled: (option: T) => boolean,
  listId: string,
  {
    expanded = true,
    wrap = false,
    onOpen,
    onCommit,
  }: {
    expanded?: boolean;
    wrap?: boolean;
    onOpen?: () => void;
    onCommit: (option: T) => void;
  }
) => {
  const [key, setKey] = useState<string | null>(null);
  const enabled = options.filter((option) => !disabled(option));
  const active =
    enabled.find((option) => keyOf(option) === key) ??
    (wrap ? enabled[0] : undefined);
  const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (expanded && active !== undefined) {
        onCommit(active);
      } else {
        onOpen?.();
      }
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    event.preventDefault();
    onOpen?.();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const edge = step === 1 ? 0 : enabled.length - 1;
    const offset =
      expanded && active !== undefined ? enabled.indexOf(active) + step : edge;
    const next =
      enabled[wrap ? (offset + enabled.length) % enabled.length : offset];
    if (next !== undefined) {
      setKey(keyOf(next));
    }
  };
  return {
    activeId:
      expanded && active !== undefined
        ? suggestionId(listId, keyOf(active))
        : undefined,
    handleKey,
    setActiveKey: setKey,
  };
};
