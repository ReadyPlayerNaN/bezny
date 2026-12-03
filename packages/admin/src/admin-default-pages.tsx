import {
  Button,
  EntityRowList,
  ExplicitLoadIndicator,
  Submit,
} from "@bezny/base";
import { Link } from "@tanstack/react-router";
import { atom, useAtomValue, useStore } from "jotai";
import { Plus } from "lucide-react";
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
import type { AdminEntityDetail } from "./admin-detail-fields.js";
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
import { useAdminFormDerivation } from "./admin-form-derivation.js";
import { useAdminFormErrors } from "./admin-form-errors.js";
import { createAdminFormFieldCommands } from "./admin-form-field-commands.js";
import { useAdminFormLifetime } from "./admin-form-lifetime.js";
import { useAdminFormTransition } from "./admin-form-transition.js";
import type { AdminFormTransition } from "./admin-form-transition.js";
import {
  isAdminFormMutationCurrent,
  isAdminFormScopeCurrent,
} from "./admin-mutation-availability.js";
import { useAdminNativeRowOrigins } from "./admin-native-row-origin.js";
import { AdminPage } from "./admin-page.js";
import { AdminProgressStatus } from "./admin-progress-status.js";
import { AdminRegisteredField } from "./admin-registered-field.js";
import { AdminReloadBoundary } from "./admin-reload-boundary.js";
import {
  AdminDefaultLoadingPage,
  AdminDefaultErrorPage,
} from "./admin-resource-states.js";
import {
  adminRouteTarget,
  useAdminRouteBindings,
} from "./admin-route-bindings.js";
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
  disabled = false,
  loading = false,
  focusDestination = false,
}: {
  command: AdminCommand;
  disabled?: boolean;
  loading?: boolean;
  focusDestination?: boolean;
}) => {
  const { t } = useTranslation("beznyAdmin");
  const [failed, setFailed] = useState(false);
  return (
    <>
      <Button
        disabled={disabled}
        loading={loading}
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
  const { collectionList } = useAdminEntityCommands();
  const { t } = useTranslation("beznyAdmin");
  return (
    <AdminPage
      heading={t("unavailable")}
      actions={
        collectionList && (
          <CommandButton command={collectionList} focusDestination />
        )
      }
    />
  );
};

export const AdminDefaultListPage = () => {
  const {
    entity,
    data: requestData,
    kind,
    request,
    selectedIds,
  } = useAdminEntityContext();
  const retained = requestData?.retainedPage;
  const data = retained ?? requestData;
  const rowOrigin = useAdminNativeRowOrigins();
  const bindings = useAdminRouteBindings();
  const commands = useAdminEntityCommands();
  const store = useStore();
  const { t } = useTranslation("beznyAdmin");
  if (!entity) {
    return null;
  }
  const detailTarget = adminRouteTarget(bindings, "detail", entity.key);
  const detailScope =
    detailTarget.scopeParam && request?.routeScope
      ? { [detailTarget.scopeParam]: request.routeScope }
      : {};
  return (
    <AdminPage
      heading={entity.label}
      actions={
        commands.create && (
          <Link
            className={chromeStyles.createLink}
            to={adminRouteTarget(bindings, "create", entity.key).path}
            params={{ entity: entity.key }}
          >
            <Plus aria-hidden="true" />
            <span>{commands.create.label}</span>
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
      {kind === "error" && <AdminDefaultErrorPage />}
      <AdminSelectionBar />
      <div className={collectionStyles.recordsRegion}>
        <div
          data-admin-collection-records=""
          className={collectionStyles.collectionRecords}
          aria-busy={kind === "loading" || undefined}
          inert={Boolean(retained)}
        >
          {data?.status === "ready" &&
            (data.items.length === 0 ? (
              <p className={collectionStyles.empty}>
                {t("defaults.empty", { defaultValue: "No records found." })}
              </p>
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
                      className={collectionStyles.recordTitle}
                      to={detailTarget.path}
                      params={{
                        ...detailScope,
                        entity: entity.key,
                        recordId: record.id,
                      }}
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
        {retained && kind === "loading" && (
          <ExplicitLoadIndicator
            label={t("defaults.loadingPage", {
              defaultValue: "Loading page {{page}}…",
              page: requestData?.query.page,
            })}
          />
        )}
      </div>
      <AdminCollectionPagination />
    </AdminPage>
  );
};
/**
 * One detail row value: a registered override renderer when present,
 * otherwise the projected form value as a plain string.
 */
const DetailFieldValue = ({
  detail,
  fieldKey,
  fallback,
  recordData,
}: {
  detail: AdminEntityDetail | undefined;
  fieldKey: string;
  fallback: string;
  recordData: unknown;
}) => {
  const fields = detail?.fields;
  const override =
    fields !== undefined && Object.hasOwn(fields, fieldKey)
      ? fields[fieldKey]
      : undefined;
  if (override === undefined) {
    return fallback;
  }
  return override.render(recordData);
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
            ...(commands.collectionList ? [commands.collectionList] : []),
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
                      <dd>
                        <DetailFieldValue
                          detail={entity.detail}
                          fieldKey={field.key}
                          fallback={String(values?.[field.key] ?? "")}
                          recordData={record.data}
                        />
                      </dd>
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
const NativeFormContent = ({
  configured,
  disabled,
  ready,
  deriveValues,
  phase,
  submit,
  submitDisabled,
  cancelCommand,
  completionCommand,
}: {
  configured: AdminEntityForm;
  disabled: boolean;
  ready: boolean;
  deriveValues: (field: AdminEntityField) => Promise<void>;
  phase: AdminFormTransition | null;
  submit: () => Promise<void>;
  submitDisabled: boolean;
  cancelCommand: AdminCommand | undefined;
  completionCommand: AdminCommand | undefined;
}) => {
  const { entity, view, data, recordId } = useAdminEntityContext();
  const form = useFormContext<AdminFormValues>();
  const { t } = useTranslation("beznyAdmin");
  const record = data?.items.find((item) => item.id === recordId);
  if (!entity) {
    return null;
  }
  return (
    <AdminPage
      heading={t(view === "update" ? "edit" : "create", {
        entity: entity.singularLabel,
        record: record?.label,
      })}
    >
      <form
        className={`${chromeStyles.form} ${chromeStyles.entityForm}`}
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
        {completionCommand && (
          <>
            <p role="alert">{t("defaults.completionError")}</p>
            <CommandButton
              command={completionCommand}
              disabled={phase !== null}
              loading={phase === "retry"}
            />
          </>
        )}

        <NativeFormActions
          phase={phase}
          submitDisabled={submitDisabled}
          cancelCommand={cancelCommand}
        />
        <FormProgress
          saving={phase === "submit"}
          deriving={(phase ?? "").startsWith("field:")}
        />
      </form>
    </AdminPage>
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
  const configured =
    entity && (view === "create" || view === "update")
      ? resolveAdminEntityForm(entity, view)
      : undefined;
  const ready = useFormReadiness(configured);
  const form = useForm<AdminFormValues>({
    ...(configured?.resolver ? { resolver: configured.resolver } : {}),
    defaultValues: configured
      ? readAdminFormValues(configured, record?.data)
      : {},
  });
  const {
    completeSave,
    initialRecord,
    failed: completionFailed,
    pendingCompletion,
    retryCompletion,
  } = useAdminFormCompletion(form, configured, isAlive);
  const canEdit = useCallback(
    () =>
      !pendingCompletion &&
      isAlive() &&
      !!entity &&
      (view === "create" || view === "update") &&
      isAdminFormScopeCurrent(
        entity,
        view,
        recordId,
        data,
        store.get(session.snapshotAtom)
      ) &&
      (!configured?.ready || store.get(configured.ready)),
    [
      pendingCompletion,
      isAlive,
      entity,
      view,
      recordId,
      data,
      session,
      configured,
      store,
    ]
  );
  const watchedValues = useWatch({ control: form.control });
  const transition = useAdminFormTransition();
  const { phase, isIdle, run } = transition;
  const canSubmit = useCallback(
    () =>
      canMutate() &&
      canEdit() &&
      (!configured?.canSubmit ||
        configured.canSubmit({
          record: record?.data,
          values: form.getValues(),
        })),
    [canMutate, canEdit, configured, form, record]
  );
  const disabled = !ready || phase !== null || pendingCompletion;
  const applyErrors = useAdminFormErrors(form, configured, {
    disabled,
    isCurrent: canMutate,
    record: record?.data,
  });
  const deriveValues = useAdminFormDerivation({
    canEdit,
    canMutate,
    configured,
    form,
    record: record?.data,
    transition,
  });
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
  const completionCommand = useMemo<AdminCommand | undefined>(
    () =>
      completionFailed && entity
        ? {
            execute: () => run("retry", retryCompletion),
            id: `${entity.key}.complete-save`,
            label: t("defaults.finishSave"),
          }
        : undefined,
    [completionFailed, entity, retryCompletion, run, t]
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
            ...(completionCommand ? [completionCommand] : []),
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
              (ready ||
                command === cancelCommand ||
                command === completionCommand) &&
              (!pendingCompletion ||
                command === cancelCommand ||
                command === completionCommand) &&
              (command.id !== `${entity.key}.save` || canSubmit())
          )
        : [],
    [
      cancelCommand,
      completionCommand,
      pendingCompletion,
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
    <FormProvider {...form}>
      <NativeFormContent
        configured={configured}
        disabled={disabled}
        ready={ready}
        deriveValues={deriveValues}
        phase={phase}
        submit={submit}
        submitDisabled={disabled || !canSubmit()}
        cancelCommand={cancelCommand}
        completionCommand={completionCommand}
      />
    </FormProvider>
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
  return (
    <AdminReloadBoundary key={scope}>
      <DefaultEntityForm />
    </AdminReloadBoundary>
  );
};
