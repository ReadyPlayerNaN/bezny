import { useId, useState } from "react";
import type { ReactNode } from "react";

import { AutocompleteSuggestions } from "./autocomplete-suggestions.js";
import {
  isComposingKey,
  useActiveSuggestion,
} from "./use-active-suggestion.js";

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
  const items = choices.filter(({ label }) =>
    label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
  );
  const { activeId, handleKey, setActiveKey } = useActiveSuggestion(
    items,
    (item) => item.value,
    (item) => Boolean(item.disabled),
    id,
    { onCommit: (item) => onChoose(item.value) }
  );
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
          setActiveKey(null);
        }}
        onKeyDown={(event) => {
          if (!isComposingKey(event)) {
            handleKey(event);
          }
        }}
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
        onActiveKeyChange={setActiveKey}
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
