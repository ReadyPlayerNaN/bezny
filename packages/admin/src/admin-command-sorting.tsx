import {
  Button,
  FieldFeedback,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bezny/base";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";

import type { AdminCommand } from "./admin-entity-model.js";
import { readAdminSortInput } from "./admin-sort-model.js";
import type { AdminSortRule } from "./admin-sort-model.js";

import styles from "./admin-sorting.module.scss";

import { prefersFinePointer } from "./admin-input-modality.js";

/** RHF-bound sorting draft for command editors. */
export const AdminCommandSorting = ({
  input,
  container,
}: {
  input: NonNullable<AdminCommand["input"]>;
  container: HTMLFormElement | null;
}) => {
  const { t, i18n } = useTranslation("beznyAdmin", { keyPrefix: "sorting" });
  const { t: chrome } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const { sorting } = input;
  const errorId = useId();
  const { field, fieldState } = useController<{ value: string }>({
    name: "value",
    rules: {
      validate: (value) =>
        (sorting &&
          readAdminSortInput(value, sorting) !== null &&
          (input.validate?.(value) ?? true)) ||
        chrome("valueInvalid"),
    },
  });
  const describedBy = fieldState.error ? errorId : undefined;
  const editor = useRef<HTMLFieldSetElement>(null);
  const nextRowId = useRef(0);
  const [rowIds, setRowIds] = useState(() => new Map<string, string>());
  const [focusRequest, setFocusRequest] = useState<{ selector: string }>();
  useLayoutEffect(() => {
    if (focusRequest) {
      editor.current
        ?.querySelector<HTMLElement>(focusRequest.selector)
        ?.focus();
    }
  }, [focusRequest]);
  if (!sorting) {
    return null;
  }
  const rules = readAdminSortInput(field.value, sorting) ?? [];
  const selected = new Set(rules.map(({ key }) => key));
  const next = sorting.fields.find(({ key }) => !selected.has(key));
  const change = (value: readonly AdminSortRule[]) =>
    field.onChange(JSON.stringify(value));
  const move = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= rules.length) {
      return;
    }
    const reordered = [...rules];
    const [rule] = reordered.splice(index, 1);
    if (rule) {
      reordered.splice(target, 0, rule);
      const continueMoving =
        offset < 0 ? target > 0 : target < rules.length - 1;
      const direction = (continueMoving ? offset : -offset) < 0 ? "up" : "down";
      setFocusRequest({
        selector: `li:nth-child(${target + 1}) [data-sort-focus="${direction}"]`,
      });
      change(reordered);
    }
  };
  return (
    <fieldset
      className={styles.editor}
      ref={editor}
      aria-describedby={describedBy}
    >
      <legend>{input.label}</legend>
      {rules.length === 0 && <p>{t("none")}</p>}
      <ol>
        {rules.map((rule, index) => {
          const label =
            sorting.fields.find(({ key }) => key === rule.key)?.label ??
            rule.key;
          const rowId = rowIds.get(rule.key) ?? `field:${rule.key}`;
          return (
            <li key={rowId}>
              <span>{t("priority", { priority: index + 1 })}</span>
              <Select
                dir={i18n.dir()}
                value={rule.key}
                onValueChange={(key) => {
                  if (
                    key &&
                    sorting.fields.some((candidate) => candidate.key === key) &&
                    (key === rule.key || !selected.has(key))
                  ) {
                    // Keep the Select mounted through its own value change so Radix
                    // can close it and return focus to the same trigger.
                    setRowIds((current) => {
                      const updated = new Map(current);
                      updated.delete(rule.key);
                      updated.set(key, rowId);
                      return updated;
                    });
                    change(
                      rules.map((current, position) =>
                        position === index ? { ...current, key } : current
                      )
                    );
                  }
                }}
              >
                <SelectTrigger
                  ref={index === 0 ? field.ref : undefined}
                  autoFocus={index === 0 && prefersFinePointer()}
                  aria-invalid={fieldState.invalid || undefined}
                  aria-describedby={describedBy}
                  onBlur={() => field.onBlur()}
                  aria-label={t("field", { priority: index + 1 })}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent container={container}>
                  {sorting.fields.flatMap((option) =>
                    option.key === rule.key || !selected.has(option.key)
                      ? [
                          <SelectItem key={option.key} value={option.key}>
                            {option.label}
                          </SelectItem>,
                        ]
                      : []
                  )}
                </SelectContent>
              </Select>
              <Select
                dir={i18n.dir()}
                value={rule.direction}
                onValueChange={(direction) => {
                  if (direction === "asc" || direction === "desc") {
                    change(
                      rules.map((current, position) =>
                        position === index ? { ...current, direction } : current
                      )
                    );
                  }
                }}
              >
                <SelectTrigger
                  onBlur={() => field.onBlur()}
                  aria-label={t("direction", { label })}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent container={container}>
                  <SelectItem value="asc">{t("asc")}</SelectItem>
                  <SelectItem value="desc">{t("desc")}</SelectItem>
                </SelectContent>
              </Select>
              <div className={styles.actions}>
                <Button
                  type="button"
                  variant="secondary"
                  data-sort-focus="up"
                  disabled={index === 0}
                  aria-label={t("upLabel", { label })}
                  onClick={() => move(index, -1)}
                >
                  {t("up")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  data-sort-focus="down"
                  disabled={index === rules.length - 1}
                  aria-label={t("downLabel", { label })}
                  onClick={() => move(index, 1)}
                >
                  {t("down")}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={t("remove", { label })}
                  data-sort-focus="remove"
                  onClick={() => {
                    const remaining = rules.filter(
                      (current) => current.key !== rule.key
                    );
                    const neighbor = Math.min(index + 1, remaining.length);
                    setFocusRequest({
                      selector: neighbor
                        ? `li:nth-child(${neighbor}) [data-sort-focus="remove"]`
                        : '[data-sort-focus="add"]',
                    });
                    change(remaining);
                  }}
                >
                  {t("removeButton")}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
      <div className={styles.actions}>
        <Button
          type="button"
          variant="secondary"
          ref={rules.length === 0 ? field.ref : undefined}
          autoFocus={rules.length === 0 && prefersFinePointer()}
          aria-describedby={describedBy}
          onBlur={() => field.onBlur()}
          data-sort-focus="add"
          disabled={!next}
          onClick={() => {
            if (next) {
              const rowId = `added:${nextRowId.current}`;
              nextRowId.current += 1;
              setRowIds((current) => new Map(current).set(next.key, rowId));
              change([...rules, { direction: "asc", key: next.key }]);
            }
          }}
        >
          {t("add")}
        </Button>
        <Button type="button" variant="secondary" onClick={() => change([])}>
          {t("clear")}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setRowIds(new Map());
            change(sorting.default ?? []);
          }}
        >
          {t("reset")}
        </Button>
      </div>
      <FieldFeedback error={fieldState.error?.message} errorId={errorId} />
    </fieldset>
  );
};
