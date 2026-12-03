import { FieldFeedback } from "@bezny/base";
import { useAtomValue, useStore } from "jotai";
import { useId, useMemo, useState } from "react";
import { useController } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { useAdminDataSession } from "./admin-entity-context.js";
import type { AdminEntityField } from "./admin-entity-fields.js";
import { AdminReferenceFilterInput } from "./admin-reference-filter-input.js";
import type { AdminReferenceFilterSource } from "./admin-reference-filter-model.js";

import styles from "./admin-chrome.module.scss";

export const AdminRegisteredReferenceField = ({
  field,
  label,
  disabled,
  source,
  onValueChange,
}: {
  field: AdminEntityField;
  label: string;
  disabled: boolean;
  source: AdminReferenceFilterSource;
  onValueChange?: () => void | Promise<void>;
}) => {
  const id = useId();
  const { t, i18n } = useTranslation("beznyAdmin");
  const session = useAdminDataSession();
  const store = useStore();
  const { key } = useAtomValue(session.snapshotAtom);
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const scope = useMemo(
    () => ({
      isCurrent: () => !disabled && store.get(session.snapshotAtom).key === key,
      locale,
      subscribe: (notify: () => void) =>
        store.sub(session.snapshotAtom, notify),
    }),
    [disabled, key, locale, session, store]
  );
  const [portalHost, setPortalHost] = useState<HTMLDivElement | null>(null);
  const { field: binding, fieldState } = useController({
    name: field.key,
    rules: { required: field.required ? t("defaults.required") : false },
  });
  const { onBlur: handleBlur } = binding;
  const error = fieldState.error?.message;
  const describedBy =
    [field.help ? `${id}-help` : null, error ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <>
      <AdminReferenceFilterInput
        reference={{ scope, source }}
        value={typeof binding.value === "string" ? binding.value : ""}
        label={label}
        required={field.required ?? false}
        disabled={disabled}
        inputRef={binding.ref}
        onBlur={handleBlur}
        name={binding.name}
        invalid={fieldState.invalid}
        describedBy={describedBy}
        portalContainer={portalHost}
        onChange={(option) => {
          binding.onChange(option);
          void onValueChange?.();
        }}
      />
      <div className={styles.portalHost} lang={locale} ref={setPortalHost} />
      <FieldFeedback
        help={field.help}
        helpId={`${id}-help`}
        error={error}
        errorId={`${id}-error`}
      />
    </>
  );
};
