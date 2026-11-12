import { useCallback } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { isAdminFieldDisabled } from "./admin-entity-fields.js";
import type {
  AdminEntityField,
  AdminEntityForm,
  AdminFormValues,
} from "./admin-entity-fields.js";
import type { useAdminFormTransition } from "./admin-form-transition.js";

/** Derive only unchanged fields under the form's existing transition and authority. */
export const useAdminFormDerivation = ({
  form,
  configured,
  record,
  canEdit,
  canMutate,
  transition: { isIdle, run },
}: {
  form: UseFormReturn<AdminFormValues>;
  configured: AdminEntityForm | undefined;
  record: unknown;
  canEdit: () => boolean;
  canMutate: () => boolean;
  transition: ReturnType<typeof useAdminFormTransition>;
}) => {
  const { t } = useTranslation("beznyAdmin");
  return useCallback(
    async (field: AdminEntityField) => {
      const derive = field.deriveValues;
      if (
        !derive ||
        !canEdit() ||
        !isIdle() ||
        isAdminFieldDisabled(field, { record, values: form.getValues() })
      ) {
        return;
      }
      const previous = form.getValues();
      await run(`field:${field.key}`, async () => {
        try {
          const patch = await derive(previous, record);
          if (canEdit() && form.getValues(field.key) === previous[field.key]) {
            for (const [key, value] of Object.entries(patch)) {
              if (
                value !== undefined &&
                configured?.fields.some(
                  (configuredField) => configuredField.key === key
                ) &&
                form.getValues(key) === previous[key]
              ) {
                form.setValue(key, value, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }
            }
          }
        } catch {
          if (canMutate()) {
            form.setError("root", { message: t("error") });
          }
        }
      });
    },
    [canMutate, canEdit, configured, form, isIdle, run, record, t]
  );
};
