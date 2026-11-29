import { useId, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import {
  AutocompleteSuggestions,
  suggestionId,
} from "./autocomplete-suggestions.js";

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
  const activeId = active ? suggestionId(id, active.value) : undefined;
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
        aria-activedescendant={activeId}
        aria-label={filterLabel}
        placeholder={filterLabel}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveValue(undefined);
        }}
        onKeyDown={navigate}
      />
      <AutocompleteSuggestions
        options={items}
        listId={id}
        labels={{ empty: emptyLabel, options: filterLabel }}
        getOptionKey={(item) => item.value}
        getOptionLabel={(item) => item.label}
        getOptionDisabled={(item) => Boolean(item.disabled)}
        renderOption={(item) => item.content}
        activeId={activeId}
        selectedKey={value ?? null}
        selectionFollowsFocus={false}
        listClassName={styles.filteredOptions ?? ""}
        optionClassName={styles.item ?? ""}
        onActiveKeyChange={setActiveValue}
        onCommit={(item) => onChoose(item.value)}
        renderOptions={(renderRow) =>
          groupSelectChoices(items).map(
            ({ choices: sectionChoices, group }) => {
              const rows = sectionChoices.map(renderRow);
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
            }
          )
        }
      />
    </>
  );
};
