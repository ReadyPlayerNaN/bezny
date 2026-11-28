import { useId, useState } from "react";

import { Button } from "../controls/button.js";
import { FieldLabel } from "../fields/field-label.js";
import { CheckboxInput } from "../inputs/checkbox-input.js";
import { RadioGroupInput, RadioInput } from "../inputs/radio-input.js";
import { TextInput } from "../inputs/text-input.js";
import { FilterPanel } from "./filter-panel.js";
import type { FilterPanelProps } from "./filter-panel.js";

import styles from "./filter.module.scss";

export interface FilterOption<TValue extends string = string> {
  value: TValue;
  label: string;
  disabled?: boolean;
}
export interface ModeFilterProps<TValue extends string = string> {
  label: string;
  value: TValue | TValue[] | null;
  options: readonly FilterOption<TValue>[];
  onChange: (value: TValue | TValue[] | null) => void;
  multiple?: boolean;
  allowAll?: boolean;
  autoOpen?: boolean;
  container?: FilterPanelProps["container"];
  searchLabel?: string;
  allLabel?: string;
  emptyLabel?: string;
  summarize?: (label: string, selectedLabels: readonly string[]) => string;
}
const selectedFilterValues = <TValue extends string>(
  value: TValue | TValue[] | null
): TValue[] => {
  if (value === null) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
};
// Namespace real option values so even an empty string cannot mean “All”.
const radioOptionValue = (value: string) => `option:${value}`;
const ModeFilterEditor = <TValue extends string>({
  label,
  value,
  options,
  onChange,
  multiple = false,
  allowAll = false,
  searchLabel = "Filter values",
  allLabel = "All",
  emptyLabel = "No matching values",
  close,
}: ModeFilterProps<TValue> & { close: () => void }) => {
  const [query, setQuery] = useState("");
  const id = useId();
  const selectedValues = selectedFilterValues(value);
  const selectedSet = new Set(selectedValues);
  const filteredOptions = options.filter((option) =>
    option.label.toLowerCase().includes(query.trim().toLowerCase())
  );
  const choices = (
    <>
      {!multiple && (
        <div className={styles.option}>
          <RadioInput id={`${id}-all`} value="" />
          <FieldLabel htmlFor={`${id}-all`}>{allLabel}</FieldLabel>
        </div>
      )}
      {multiple && allowAll && (
        <Button
          variant="secondary"
          className={styles.allAction}
          aria-disabled={selectedValues.length === 0 || undefined}
          onClick={() => {
            if (selectedValues.length > 0) {
              onChange(null);
            }
          }}
        >
          {allLabel}
        </Button>
      )}
      {filteredOptions.map((option, index) => (
        <div className={styles.option} key={option.value}>
          {multiple ? (
            <CheckboxInput
              id={`${id}-option-${index}`}
              checked={selectedSet.has(option.value)}
              disabled={option.disabled ?? false}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...selectedValues, option.value]
                    : selectedValues.filter(
                        (selected) => selected !== option.value
                      )
                )
              }
            />
          ) : (
            <RadioInput
              id={`${id}-option-${index}`}
              value={radioOptionValue(option.value)}
              disabled={option.disabled ?? false}
            />
          )}
          <FieldLabel htmlFor={`${id}-option-${index}`}>
            {option.label}
          </FieldLabel>
        </div>
      ))}
      {filteredOptions.length === 0 ? <output>{emptyLabel}</output> : null}
    </>
  );
  return (
    <>
      <TextInput
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label={searchLabel}
        placeholder={searchLabel}
      />
      {multiple ? (
        <fieldset aria-label={label} className={styles.options}>
          {choices}
        </fieldset>
      ) : (
        <RadioGroupInput
          aria-label={label}
          value={typeof value === "string" ? radioOptionValue(value) : ""}
          onValueChange={(next) => {
            onChange(
              options.find((option) => radioOptionValue(option.value) === next)
                ?.value ?? null
            );
            close();
          }}
        >
          {choices}
        </RadioGroupInput>
      )}
    </>
  );
};
export const ModeFilter = <TValue extends string = string>({
  summarize,
  ...props
}: ModeFilterProps<TValue>) => {
  const selectedValues = selectedFilterValues(props.value);
  const selectedSet = new Set(selectedValues);
  const selectedLabels: string[] = [];
  for (const option of props.options) {
    if (selectedSet.has(option.value)) {
      selectedLabels.push(option.label);
    }
  }
  const summary =
    selectedLabels.length > 0
      ? selectedLabels.join(", ")
      : (props.allLabel ?? "All");
  return (
    <FilterPanel
      label={
        summarize?.(props.label, selectedLabels) ?? `${props.label}: ${summary}`
      }
      selected={selectedValues.length > 0}
      {...(props.autoOpen === undefined ? {} : { autoOpen: props.autoOpen })}
      {...(props.container === undefined ? {} : { container: props.container })}
    >
      {(close) => <ModeFilterEditor {...props} close={close} />}
    </FilterPanel>
  );
};
