import { Button, EntityRowList, Submit } from "@bezny/base";
import { Link } from "@tanstack/react-router";
import { useStore } from "jotai";
import { useCallback, useMemo, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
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
} from "./admin-entity-fields.js";
import {
  readAdminFormValues,
  resolveAdminEntityForm,
  isAdminSensitiveField,
  isAdminFieldDisabled,
} from "./admin-entity-fields.js";
import { adminSelectionAtom } from "./admin-entity-model.js";
import type { AdminCommand } from "./admin-entity-model.js";
import { useAdminFormErrors } from "./admin-form-errors.js";
import { createAdminFormFieldCommands } from "./admin-form-field-commands.js";
import {
  useAdminFormLifetime,
  useAdminFormNavigationLifetime,
} from "./admin-form-lifetime.js";
import { isAdminFormMutationCurrent } from "./admin-mutation-availability.js";
import { AdminPage } from "./admin-page.js";
import { AdminProgressStatus } from "./admin-progress-status.js";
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

const FormProgress = ({
  saving,
  deriving,
}: {
  saving: boolean;
  deriving: boolean;
}) => {
  const { t } = useTranslation("beznyAdmin");
  let message = "";
  if (saving) {
    message = t("defaults.saving");
  } else if (deriving) {
    message = t("defaults.updatingFields");
  }
  return <AdminProgressStatus>{message}</AdminProgressStatus>;
};

const CommandButton = ({
  command,
  focusDestination = false,
}: {
  command: AdminCommand;
  focusDestination?: boolean;
}) => {
  const { t } = useTranslation("beznyAdmin");
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        variant={command.destructive ? "critical" : "secondary"}
        onClick={async (event) => {
          const button = event.currentTarget;
          const document = button.ownerDocument;
          const main =
            focusDestination && document.activeElement === button
              ? button.closest("main")
              : null;
          if (main) {
            if (!main.hasAttribute("tabindex")) {
              main.tabIndex = -1;
            }
            main.focus({ preventScroll: true });
          }
          setFailed(false);
          try {
            await command.execute();
          } catch {
            setFailed(true);
          }
          document.defaultView?.requestAnimationFrame(() => {
            if (!main?.isConnected || document.activeElement !== main) {
              return;
            }
            const destination = button.isConnected
              ? button
              : (main.querySelector("h1") ?? main);
            if (
              !destination.hasAttribute("tabindex") &&
              destination !== button
            ) {
              destination.tabIndex = -1;
            }
            destination.focus();
          });
        }}
      >
        {command.label}
      </Button>
      {failed && <p role="alert">{t("error")}</p>}
    </>
  );
};
export const AdminDefaultUnavailablePage = () => {
  const { list } = useAdminEntityCommands();
  const { t } = useTranslation("beznyAdmin");
  return (
    <AdminPage
      heading={t("unavailable")}
      actions={<CommandButton command={list} focusDestination />}
    />
  );
};

export const AdminDefaultListPage = () => {
  const {
    entity,
    data: requestData,
    kind,
    selectedIds,
  } = useAdminEntityContext();
  const retained = requestData?.retainedPage;
  const data = retained ?? requestData;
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
      actions={
        commands.create && (
          <Link
            className={chromeStyles.createLink}
            to={bindings.create.path}
            params={{ entity: entity.key }}
          >
            {commands.create.label}
          </Link>
        )
      }
    >
      <div className={collectionStyles.collectionTools}>
        <AdminCollectionFilters />
        <AdminCollectionSorting />
      </div>
      {kind === "loading" && !retained && (
        <AdminDefaultLoadingPage collection />
      )}
      <AdminProgressStatus>
        {retained &&
          kind === "loading" &&
          t("defaults.loadingPage", { page: requestData?.query.page })}
      </AdminProgressStatus>
      {kind === "error" && <AdminDefaultErrorPage />}
      <AdminSelectionBar />
      <div
        data-admin-collection-records=""
        className={collectionStyles.collectionRecords}
        aria-busy={kind === "loading" || undefined}
        inert={Boolean(retained)}
      >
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
                actions: commands.forRecord(record.id).map((command) => ({
                  bulkable: false,
                  key: command.id,
                  label: command.menuLabel ?? command.label,
                  onSelect: command.execute,
                  tone: command.destructive ? "critical" : "secondary",
                })),
                description: entity.columns?.length ? (
                  <dl
                    className={collectionStyles.recordSummary}
                    data-admin-record-summary=""
                  >
                    {entity.columns.map((column) => {
                      const value = column.render(record.data, "list");
                      if (value === null || value === undefined) {
                        return null;
                      }
                      return (
                        <div key={column.key} data-admin-column={column.key}>
                          <dt>
                            {t(column.labelKey ?? column.label, {
                              defaultValue: column.label,
                            })}
                            :
                          </dt>
                          <dd>{value}</dd>
                        </div>
                      );
                    })}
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
      </div>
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
      <dl
        className={collectionStyles.recordDetails}
        data-admin-record-details=""
      >
        {entity.columns
          ? entity.columns.map((column) => (
              <div key={column.key} data-admin-column={column.key}>
                <dt>
                  {t(column.labelKey ?? column.label, {
                    defaultValue: column.label,
                  })}
                  :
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
                        :
                      </dt>
                      <dd>{String(values?.[field.key] ?? "")}</dd>
                    </div>,
                  ]
            )}
      </dl>
    </AdminPage>
  );
};
const DefaultEntityForm = () => {
  const { entity, data, recordId, view } = useAdminEntityContext();
  const session = useAdminDataSession();
  const store = useStore();
  const isAlive = useAdminFormLifetime();
  const isNavigationAlive = useAdminFormNavigationLifetime();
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
  // Borrow the starting detached detail alongside RHF's initial values, never
  // replace it with newer hints or treat it as current mutation authority.
  // oxlint-disable-next-line react/hook-use-state -- Read-only edit origin, deliberately never replaced by newer hints.
  const [initialRecord] = useState(() => record?.data);
  const configured =
    entity && (view === "create" || view === "update")
      ? resolveAdminEntityForm(entity, view)
      : undefined;
  const form = useForm<AdminFormValues>({
    ...(configured?.resolver ? { resolver: configured.resolver } : {}),
    defaultValues: configured
      ? readAdminFormValues(configured, record?.data)
      : {},
  });
  const watchedValues = useWatch({ control: form.control });
  const [deriving, setDeriving] = useState(0);
  const applyErrors = useAdminFormErrors(form, configured, {
    disabled: form.formState.isSubmitting || deriving > 0,
    isCurrent: canMutate,
    record: record?.data,
  });
  const deriveValues = useCallback(
    async (field: AdminEntityField) => {
      if (
        !field.deriveValues ||
        !canMutate() ||
        isAdminFieldDisabled(field, {
          record: record?.data,
          values: form.getValues(),
        })
      ) {
        return;
      }
      const previous = form.getValues();
      setDeriving((count) => count + 1);
      try {
        const patch = await field.deriveValues(previous, record?.data);
        if (canMutate() && form.getValues(field.key) === previous[field.key]) {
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
      if (isAlive()) {
        setDeriving((count) => count - 1);
      }
    },
    [canMutate, configured, form, isAlive, record, t]
  );
  const [saving, setSaving] = useState(false);
  const save = useMemo(
    () => async (values: AdminFormValues) => {
      // RHF may yield during validation: check live scope and current hints now.
      if (!entity || saving || deriving > 0 || !canMutate()) {
        return;
      }
      setSaving(true);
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
        const current = store.get(session.snapshotAtom);
        if (
          (isNavigationAlive?.() ?? isAlive()) &&
          current.entity === entity.key &&
          current.key === data?.key
        ) {
          await navigate(
            entity.screens.detail
              ? {
                  entity: entity.key,
                  recordId: result.id,
                  view: "detail",
                }
              : { entity: entity.key, view: "list" }
          );
        }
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
      if (isAlive()) {
        setSaving(false);
      }
    },
    [
      applyErrors,
      canMutate,
      configured,
      data,
      deriving,
      entity,
      initialRecord,
      isAlive,
      isNavigationAlive,
      navigate,
      recordId,
      saving,
      session,
      store,
      t,
      view,
    ]
  );
  const pageCommands = useMemo<AdminCommand[]>(
    () =>
      entity
        ? [
            {
              execute: async () => {
                if (canMutate()) {
                  await form.handleSubmit(save)();
                }
              },
              id: `${entity.key}.save`,
              label: t("defaults.save", { defaultValue: "Save" }),
            },
            {
              execute: () =>
                navigate(
                  view === "update" && recordId
                    ? { entity: entity.key, recordId, view: "detail" }
                    : { entity: entity.key, view: "list" }
                ),
              id: `${entity.key}.cancel`,
              label: t("defaults.cancel", { defaultValue: "Cancel" }),
            },
            ...createAdminFormFieldCommands({
              deriveValues,
              entityKey: entity.key,
              fields: configured?.fields ?? [],
              form,
              isAvailable: (field) =>
                !isAdminFieldDisabled(field, {
                  record: record?.data,
                  values: form.getValues(),
                }),
              translate: t,
              values: watchedValues,
            }).map((command) => ({
              ...command,
              execute: () => (canMutate() ? command.execute() : undefined),
              ...(command.input
                ? {
                    input: {
                      ...command.input,
                      execute: (value: string) =>
                        canMutate() ? command.input?.execute(value) : undefined,
                    },
                  }
                : {}),
            })),
          ]
        : [],
    [
      canMutate,
      configured,
      deriveValues,
      entity,
      form,
      navigate,
      record,
      recordId,
      save,
      t,
      view,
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
          onSubmit={form.handleSubmit(save)}
        >
          <fieldset
            className={chromeStyles.fields}
            disabled={form.formState.isSubmitting || deriving > 0}
            aria-label={entity.singularLabel}
          >
            {configured.fields.map((field) => (
              <AdminRegisteredField
                key={field.key}
                field={field}
                disabled={isAdminFieldDisabled(field, {
                  record: record?.data,
                  values: form.getValues(),
                })}
                onValueChange={() => deriveValues(field)}
              />
            ))}
          </fieldset>
          {form.formState.errors.root && (
            <p role="alert">{form.formState.errors.root.message}</p>
          )}
          <div className={chromeStyles.actions}>
            <Submit
              loading={saving}
              disabled={form.formState.isSubmitting || deriving > 0}
            >
              {t("defaults.save", { defaultValue: "Save" })}
            </Submit>
            {pageCommands[1] && <CommandButton command={pageCommands[1]} />}
            <FormProgress saving={saving} deriving={deriving > 0} />
          </div>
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
