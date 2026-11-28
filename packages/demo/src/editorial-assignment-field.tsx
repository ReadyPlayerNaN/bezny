import type { AdminFieldComponentProps } from "@bezny/admin/adapters";
import {
  FieldFeedback,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bezny/base";
import { useEffect, useId, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";

import type { EditorialRecord } from "./editorial-records.js";
import type { EditorialRepositoryClient } from "./editorial-repository-client.js";

import styles from "./editorial-admin.module.scss";

const assignmentPageSize = 100;
type Choices = { key: string } & (
  | { status: "error" }
  | { status: "ready"; records: readonly EditorialRecord[] }
);

const readAssignments = async (
  repository: EditorialRepositoryClient,
  entity: string,
  locale: string,
  signal: AbortSignal
) => {
  const { list } = repository.adapter(entity);
  const query = { filters: {}, locale, page: 1, pageSize: assignmentPageSize };
  const first = await list(query, { signal });
  if (first.total <= assignmentPageSize) {
    return first.items;
  }
  // The demo worker caps all datasets together at 200 records.
  const second = await list({ ...query, page: 2 }, { signal });
  return [...first.items, ...second.items];
};

export const EditorialAssignmentField = ({
  field,
  disabled,
  onValueChange,
  entity,
  repository,
}: AdminFieldComponentProps & {
  entity: string;
  repository: EditorialRepositoryClient;
}) => {
  const { t, i18n } = useTranslation("editorial");
  const {
    field: { name, onBlur: handleBlur, onChange, ref, value: fieldValue },
    fieldState,
  } = useController({ name: field.key });
  const id = useId();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const [result, setResult] = useState<Choices | null>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [retry, setRetry] = useState(0);
  const key = `${entity}:${locale}:${retry}`;
  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;
    const load = async () => {
      try {
        const records = await readAssignments(
          repository,
          entity,
          locale,
          signal
        );
        if (!signal.aborted) {
          setResult({ key, records, status: "ready" });
        }
      } catch {
        if (!signal.aborted) {
          setResult({ key, status: "error" });
        }
      }
    };
    void load();
    return () => request.abort();
  }, [repository, entity, locale, key]);
  const choices = result?.key === key ? result : null;
  const error = fieldState.error?.message;
  const value =
    typeof fieldValue === "string" && fieldValue ? fieldValue : "none";
  return (
    <div className={styles.assignmentField}>
      <FieldLabel htmlFor={id}>
        {i18n.t(field.labelKey ?? field.label, { defaultValue: field.label })}
      </FieldLabel>
      <Select
        name={name}
        dir={i18n.dir(locale)}
        value={value}
        disabled={disabled || choices?.status !== "ready"}
        onValueChange={(next) => {
          onChange(next === "none" ? "" : next);
          void onValueChange?.();
        }}
      >
        <SelectTrigger
          id={id}
          ref={ref}
          onBlur={handleBlur}
          aria-invalid={fieldState.invalid}
          aria-describedby={error ? `${id}-error` : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent container={host}>
          <SelectItem value="none">{t("unassigned")}</SelectItem>
          {choices?.status === "ready" &&
            choices.records.map((record) => (
              <SelectItem key={record.id} value={record.id}>
                {record.title}
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <div className={styles.assignmentPortal} ref={setHost} />
      <FieldFeedback error={error} errorId={`${id}-error`} />
      <output className={styles.assignmentStatus}>
        {choices ? "" : i18n.t("beznyAdmin:loading")}
      </output>
      {choices?.status === "error" && (
        <div>
          <p role="alert">{i18n.t("beznyAdmin:error")}</p>
          <button
            type="button"
            onClick={() => {
              setRetry((count) => count + 1);
            }}
          >
            {i18n.t("beznyAdmin:retry")}
          </button>
        </div>
      )}
    </div>
  );
};
