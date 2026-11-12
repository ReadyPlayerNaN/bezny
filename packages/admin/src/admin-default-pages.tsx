import { Button, EntityRowList, Submit } from "@bezny/base";
import { Link } from "@tanstack/react-router";
import { atom, useAtomValue, useStore } from "jotai";
import { useCallback, useMemo, useState } from "react";
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from "react-hook-form";
import { useTranslation } from "react-i18next";

import {
  AdminCollectionFilters,
  AdminCollectionPagination,
} from "./admin-collection-controls.js";
import { AdminCollectionSorting } from "./admin-collection-sorting.js";
import { AdminDetailActions } from "./admin-detail-actions.js";
import {
  useAdminEntityCommands,
  useAdminEntityNavigate,
  useAdminPageCommands,
} from "./admin-entity-commands.js";
import {
  useAdminEntityContext,
  useAdminDataSession,
  useAdminEntityPresentation,
} from "./admin-entity-context.js";
import type {
  AdminFormValues,
  AdminEntityField,
  AdminEntityForm,
} from "./admin-entity-fields.js";
import {
  readAdminFormValues,
  resolveAdminEntityForm,
  isAdminSensitiveField,
  isAdminFieldDisabled,
} from "./admin-entity-fields.js";
import { adminSelectionAtom } from "./admin-entity-model.js";
import type { AdminCommand } from "./admin-entity-model.js";
import { useAdminFormCompletion } from "./admin-form-completion.js";
import { useAdminFormErrors } from "./admin-form-errors.js";
import { createAdminFormFieldCommands } from "./admin-form-field-commands.js";
import { useAdminFormLifetime } from "./admin-form-lifetime.js";
import { useAdminFormTransition } from "./admin-form-transition.js";
import type { AdminFormTransition } from "./admin-form-transition.js";
import { isAdminFormMutationCurrent } from "./admin-mutation-availability.js";
import { useAdminNativeRowOrigins } from "./admin-native-row-origin.js";
import { AdminPage } from "./admin-page.js";
import { AdminRegisteredField } from "./admin-registered-field.js";
import {
  AdminDefaultLoadingPage,
  AdminDefaultErrorPage,
} from "./admin-resource-states.js";
import { useAdminRouteBindings } from "./admin-route-bindings.js";
import { AdminSelectionBar } from "./admin-selection-bar.js";

import chromeStyles from "./admin-chrome.module.scss";
import collectionStyles from "./admin-collection.module.scss";

export {
  AdminDefaultLoadingPage,
  AdminDefaultErrorPage,
} from "./admin-resource-states.js";

const CommandButton = ({
  command,
  disabled = false,
  loading = false,
}: {
  command: AdminCommand;
  disabled?: boolean;
  loading?: boolean;
}) => {
  const { t } = useTranslation("beznyAdmin");
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        disabled={disabled}
        loading={loading}
        variant={command.destructive ? "critical" : "secondary"}
        onClick={async () => {
          setFailed(false);
          try {
            await command.execute();
          } catch {
            setFailed(true);
          }
        }}
      >
        {command.label}
      </Button>
      {failed && <p role="alert">{t("error")}</p>}
    </>
  );
};
const NativeFormActions = ({
  phase,
  submitDisabled,
  cancelCommand,
}: {
  phase: AdminFormTransition | null;
  submitDisabled: boolean;
  cancelCommand: AdminCommand | undefined;
}) => {
  const { t } = useTranslation("beznyAdmin");
  return (
    <div className={chromeStyles.actions}>
      <Submit disabled={submitDisabled} loading={phase === "submit"}>
        {t("defaults.save", { defaultValue: "Save" })}
      </Submit>
      {cancelCommand && (
        <CommandButton
          command={cancelCommand}
          disabled={phase !== null}
          loading={phase === "cancel"}
        />
      )}
    </div>
  );
};
export const AdminDefaultUnavailablePage = () => {
  const { list } = useAdminEntityCommands();
  const { t } = useTranslation("beznyAdmin");
  return (
    <AdminPage
      heading={t("unavailable")}
      actions={<CommandButton command={list} />}
    />
  );
};

export const AdminDefaultListPage = () => {
  const { entity, data, kind, selectedIds } = useAdminEntityContext();
  const rowOrigin = useAdminNativeRowOrigins();
  const bindings = useAdminRouteBindings();
  const commands = useAdminEntityCommands();
  const store = useStore();
  const { t } = useTranslation("beznyAdmin");
  if (!entity) {
    return null;
  }
  return (
    <AdminPage
      heading={entity.label}
      actions={commands.create && <CommandButton command={commands.create} />}
    >
      <AdminCollectionFilters />
      <AdminCollectionSorting />
      {kind === "loading" && <AdminDefaultLoadingPage collection />}
      {kind === "error" && <AdminDefaultErrorPage />}
      <AdminSelectionBar />
      {data?.status === "ready" &&
        (data.items.length === 0 ? (
          <p>{t("defaults.empty", { defaultValue: "No records found." })}</p>
        ) : (
          <EntityRowList
            selectable
            selectedIds={selectedIds}
            onSelectedIdsChange={(ids) =>
              store.set(adminSelectionAtom, { entity: entity.key, ids })
            }
            groupLabel={(row) => t("defaults.item", { id: row.id })}
            menuLabel={(row) =>
              t("defaults.actions", {
                record:
                  data.items.find((item) => item.id === row.id)?.label ??
                  row.id,
              })
            }
            selectLabel={(row) => commands.forSelection(row.id).label}
            selectionActions={commands.selectionCommands.map((command) => ({
              key: command.id,
              label: command.menuLabel ?? command.label,
              onSelect: command.execute,
              tone: command.destructive ? "critical" : "secondary",
            }))}
            rows={data.items.map((record) => ({
              ...rowOrigin(record.id),
              actions: commands.forRecord(record.id).map((command) => ({
                bulkable: false,
                key: command.id,
                label: command.menuLabel ?? command.label,
                onSelect: command.execute,
                tone: command.destructive ? "critical" : "secondary",
              })),
              description: entity.columns?.length ? (
                <dl className={collectionStyles.recordSummary}>
                  {entity.columns.map((column) => (
                    <div key={column.key}>
                      <dt>
                        {t(column.labelKey ?? column.label, {
                          defaultValue: column.label,
                        })}
                        :
                      </dt>
                      <dd>{column.render(record.data, "list")}</dd>
                    </div>
                  ))}
                </dl>
              ) : undefined,
              id: record.id,
              title: entity.screens.detail ? (
                <Link
                  to={bindings.detail.path}
                  params={{ entity: entity.key, recordId: record.id }}
                >
                  {record.label}
                </Link>
              ) : (
                record.label
              ),
            }))}
          />
        ))}
      <AdminCollectionPagination />
    </AdminPage>
  );
};
export const AdminDefaultDetailPage = () => {
  const { entity, data, recordId } = useAdminEntityContext();
  const commands = useAdminEntityCommands();
  const { t } = useTranslation("beznyAdmin");
  const record = data?.items.find((item) => item.id === recordId);
  if (!entity || !record) {
    return null;
  }
  const detailForm = entity.form ?? entity.forms?.update;
  const values =
    !entity.columns && detailForm
      ? readAdminFormValues(detailForm, record.data)
      : undefined;
  return (
    <AdminPage
      heading={record.label}
      actions={
        <AdminDetailActions
          commands={[
            commands.list,
            ...commands
              .forRecord(record.id)
              .filter((command) => command.location?.view !== "detail"),
          ]}
        />
      }
    >
      <dl>
        {entity.columns
          ? entity.columns.map((column) => (
              <div key={column.key}>
                <dt>
                  {t(column.labelKey ?? column.label, {
                    defaultValue: column.label,
                  })}
                </dt>
                <dd>{column.render(record.data, "detail")}</dd>
              </div>
            ))
          : detailForm?.fields.flatMap((field) =>
              isAdminSensitiveField(field)
                ? []
                : [
                    <div key={field.key}>
                      <dt>
                        {t(field.labelKey ?? field.label, {
                          defaultValue: field.label,
                        })}
                      </dt>
                      <dd>{String(values?.[field.key] ?? "")}</dd>
                    </div>,
                  ]
            )}
      </dl>
    </AdminPage>
  );
};
const defaultFormReadyAtom = atom(true);
const useFormReadiness = (configured: AdminEntityForm | undefined) =>
  useAtomValue(configured?.ready ?? defaultFormReadyAtom);
const NativeFormFields = ({
  configured,
  disabled,
  ready,
  record,
  label,
  deriveValues,
}: {
  configured: AdminEntityForm;
  disabled: boolean;
  ready: boolean;
  record: unknown;
  label: string;
  deriveValues: (field: AdminEntityField) => Promise<void>;
}) => {
  const form = useFormContext<AdminFormValues>();
  return (
    <fieldset
      className={chromeStyles.fields}
      disabled={disabled}
      aria-label={label}
    >
      {configured.fields.map((field) => (
        <AdminRegisteredField
          key={field.key}
          field={field}
          disabled={
            !ready ||
            isAdminFieldDisabled(field, { record, values: form.getValues() })
          }
          onValueChange={() => deriveValues(field)}
        />
      ))}
    </fieldset>
  );
};
const DefaultEntityForm = () => {
  const { entity, data, recordId, view } = useAdminEntityContext();
  const session = useAdminDataSession();
  const store = useStore();
  const isAlive = useAdminFormLifetime();
  const canMutate = useCallback(
    () =>
      isAlive() &&
      !!entity &&
      (view === "create" || view === "update") &&
      isAdminFormMutationCurrent(
        entity,
        view,
        recordId,
        data,
        store.get(session.snapshotAtom)
      ),
    [data, entity, isAlive, recordId, session, store, view]
  );
  const navigate = useAdminEntityNavigate();
  const { t } = useTranslation("beznyAdmin");
  const record = data?.items.find((item) => item.id === recordId);
  // Only an acknowledged own save may rebase this origin; background hints
  // never replace the record against which the operator started editing.
  const [initialRecord, setInitialRecord] = useState(() => record?.data);
  const configured =
    entity && (view === "create" || view === "update")
      ? resolveAdminEntityForm(entity, view)
      : undefined;
  const ready = useFormReadiness(configured);
  const canEdit = useCallback(
    () => canMutate() && (!configured?.ready || store.get(configured.ready)),
    [canMutate, configured, store]
  );
  const form = useForm<AdminFormValues>({
    ...(configured?.resolver ? { resolver: configured.resolver } : {}),
    defaultValues: configured
      ? readAdminFormValues(configured, record?.data)
      : {},
  });
  const watchedValues = useWatch({ control: form.control });
  const { phase, isIdle, run } = useAdminFormTransition();
  const deriving = (phase ?? "").startsWith("field:");
  const canSubmit = useCallback(
    () =>
      canEdit() &&
      (!configured?.canSubmit ||
        configured.canSubmit({
          record: record?.data,
          values: form.getValues(),
        })),
    [canEdit, configured, form, record]
  );
  const disabled = !ready || phase !== null;
  const applyErrors = useAdminFormErrors(form, configured, {
    disabled,
    isCurrent: canMutate,
    record: record?.data,
  });
  const deriveValues = useCallback(
    async (field: AdminEntityField) => {
      const derive = field.deriveValues;
      if (
        !derive ||
        !canEdit() ||
        !isIdle() ||
        isAdminFieldDisabled(field, {
          record: record?.data,
          values: form.getValues(),
        })
      ) {
        return;
      }
      const previous = form.getValues();
      await run(`field:${field.key}`, async () => {
        try {
          const patch = await derive(previous, record?.data);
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
  const completeSave = useAdminFormCompletion(
    form,
    configured,
    setInitialRecord,
    isAlive
  );
  const save = useMemo(
    () => async (values: AdminFormValues) => {
      // RHF may yield during validation: check live scope and current hints now.
      if (!entity || !canSubmit()) {
        return;
      }
      const parsedValues = Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          configured?.fields.some(
            (field) => field.key === key && field.type === "number"
          ) && value !== ""
            ? Number(value)
            : value,
        ])
      );
      try {
        const result =
          view === "update" && recordId
            ? await session.update(
                entity.key,
                recordId,
                parsedValues,
                initialRecord
              )
            : await session.create(entity.key, parsedValues);
        await completeSave(result);
      } catch (error) {
        if (canMutate()) {
          applyErrors(
            error,
            t("defaults.saveError", {
              defaultValue: "Could not save. Check the values and try again.",
            })
          );
        }
      }
    },
    [
      applyErrors,
      canMutate,
      canSubmit,
      completeSave,
      configured,
      entity,
      initialRecord,
      recordId,
      session,
      t,
      view,
    ]
  );
  const submit = useCallback(async () => {
    if (canSubmit()) {
      await run("submit", () => form.handleSubmit(save)());
    }
  }, [canSubmit, form, run, save]);
  const cancelCommand = useMemo<AdminCommand | undefined>(
    () =>
      entity
        ? {
            execute: () =>
              run("cancel", () =>
                navigate(
                  configured?.cancelDestination !== "list" &&
                    view === "update" &&
                    recordId
                    ? { entity: entity.key, recordId, view: "detail" }
                    : { entity: entity.key, view: "list" }
                )
              ),
            id: `${entity.key}.cancel`,
            label: t("defaults.cancel", { defaultValue: "Cancel" }),
          }
        : undefined,
    [configured, entity, navigate, recordId, run, t, view]
  );
  const pageCommands = useMemo<AdminCommand[]>(
    () =>
      entity
        ? [
            {
              execute: submit,
              id: `${entity.key}.save`,
              label: t("defaults.save", { defaultValue: "Save" }),
            },
            ...(cancelCommand ? [cancelCommand] : []),
            ...createAdminFormFieldCommands({
              deriveValues,
              entityKey: entity.key,
              fields: configured?.fields ?? [],
              form,
              isAvailable: (field) =>
                canEdit() &&
                isIdle() &&
                !isAdminFieldDisabled(field, {
                  record: record?.data,
                  values: form.getValues(),
                }),
              translate: t,
              values: watchedValues,
            }).map((command) => ({
              ...command,
              execute: () =>
                canEdit() && isIdle() ? command.execute() : undefined,
              ...(command.input
                ? {
                    input: {
                      ...command.input,
                      execute: (value: string) =>
                        canEdit() && isIdle()
                          ? command.input?.execute(value)
                          : undefined,
                    },
                  }
                : {}),
            })),
          ].filter(
            (command) =>
              phase === null &&
              (ready || command === cancelCommand) &&
              (command.id !== `${entity.key}.save` || canSubmit())
          )
        : [],
    [
      cancelCommand,
      canSubmit,
      canEdit,
      isIdle,
      phase,
      configured,
      deriveValues,
      entity,
      form,
      ready,
      record,
      submit,
      t,
      watchedValues,
    ]
  );
  useAdminPageCommands(pageCommands);
  if (!entity || !configured) {
    return null;
  }
  return (
    <AdminPage
      heading={t(view === "update" ? "edit" : "create", {
        entity: entity.singularLabel,
        record: record?.label,
      })}
    >
      <FormProvider {...form}>
        <form
          className={chromeStyles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <NativeFormFields
            configured={configured}
            disabled={disabled}
            ready={ready}
            record={record?.data}
            label={entity.singularLabel}
            deriveValues={deriveValues}
          />
          {form.formState.errors.root && (
            <p role="alert">{form.formState.errors.root.message}</p>
          )}
          {deriving && <AdminDefaultLoadingPage />}
          <NativeFormActions
            phase={phase}
            submitDisabled={disabled || !canSubmit()}
            cancelCommand={cancelCommand}
          />
        </form>
      </FormProvider>
    </AdminPage>
  );
};
export const AdminDefaultFormPage = () => {
  const { scope, kind } = useAdminEntityContext();
  const { NotFound } = useAdminEntityPresentation();
  if (kind === "unavailable") {
    return <NotFound />;
  }
  if (kind === "loading") {
    return <AdminDefaultLoadingPage />;
  }
  if (kind === "error") {
    return <AdminDefaultErrorPage />;
  }
  return <DefaultEntityForm key={scope} />;
};
