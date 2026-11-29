import { useId, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import styles from "./select.module.scss";

export interface SelectChoice {
  value: string;
  label: string;
  content: ReactNode;
  group?: SelectChoiceGroup;
  disabled?: boolean;
}

export interface SelectChoiceGroup {
  id: string;
  label: string;
  separated: boolean;
}

export const groupSelectChoices = (choices: readonly SelectChoice[]) => {
  const groups: {
    choices: SelectChoice[];
    group: SelectChoiceGroup | undefined;
  }[] = [];
  for (const choice of choices) {
    const last = groups.at(-1);
    if (last && last.group === choice.group) {
      last.choices.push(choice);
    } else {
      groups.push({ choices: [choice], group: choice.group });
    }
  }
  return groups;
};

export const SelectFilter = ({
  choices,
  value,
  onChoose,
  filterLabel,
  emptyLabel,
}: {
  choices: readonly SelectChoice[];
  value: string | undefined;
  onChoose: (value: string) => void;
  filterLabel: string;
  emptyLabel: string;
}) => {
  const id = useId();
  const [query, setQuery] = useState("");
  const [activeValue, setActiveValue] = useState<string>();
  const items = choices.filter(({ label }) =>
    label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  );
  const enabled = items.filter(({ disabled }) => !disabled);
  const active = enabled.find((item) => item.value === activeValue);
  const optionId = (item: SelectChoice) =>
    `${id}-${encodeURIComponent(item.value)}`;
  const options = useRef<HTMLDivElement>(null);
  const navigate = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (active) {
        onChoose(active.value);
      }
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
      return;
    }
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const start = direction === 1 ? -1 : enabled.length;
    const next =
      enabled[(active ? enabled.indexOf(active) : start) + direction];
    if (next) {
      setActiveValue(next.value);
      // oxlint-disable-next-line unicorn/prefer-query-selector -- Option IDs are strings, not CSS selectors.
      const element = options.current?.ownerDocument.getElementById(
        optionId(next)
      );
      element?.scrollIntoView?.({ block: "nearest" });
    }
  };
  return (
    <>
      <input
        className={styles.filter}
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        aria-controls={id}
        aria-activedescendant={active ? optionId(active) : undefined}
        aria-label={filterLabel}
        placeholder={filterLabel}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveValue(undefined);
        }}
        onKeyDown={navigate}
      />
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Native selects cannot contain an editable filter.
        role="listbox"
        aria-label={filterLabel}
        id={id}
        ref={options}
        className={styles.filteredOptions}
      >
        {groupSelectChoices(items).map(({ choices: sectionChoices, group }) => {
          const rows = sectionChoices.map((item) => (
            <button
              type="button"
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Editable combobox listbox option.
              role="option"
              tabIndex={-1}
              key={item.value}
              id={optionId(item)}
              aria-selected={value === item.value}
              disabled={item.disabled}
              data-disabled={item.disabled || undefined}
              data-highlighted={active === item || undefined}
              className={styles.item}
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => {
                if (!item.disabled) {
                  setActiveValue(item.value);
                }
              }}
              onClick={() => onChoose(item.value)}
            >
              {item.content}
            </button>
          ));
          return group ? (
            <div
              key={group.id}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Native optgroup cannot contain custom listbox options.
              role="group"
              aria-label={group.label || undefined}
              className={group.separated ? styles.separator : undefined}
            >
              {group.label && (
                <div aria-hidden="true" className={styles.label}>
                  {group.label}
                </div>
              )}
              {rows}
            </div>
          ) : (
            rows
          );
        })}
      </div>
      {items.length === 0 && (
        <output className={styles.label}>{emptyLabel}</output>
      )}
    </>
  );
};
