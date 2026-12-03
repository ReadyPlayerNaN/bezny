import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  Submit,
} from "@bezny/base";
import { atom, useAtom, useAtomValue } from "jotai";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import {
  AdminActionReadStatus,
  useAdminActionReadRecovery,
} from "./admin-action-read-recovery.js";
import {
  adminActionRequestAtom,
  currentAdminActionScope,
} from "./admin-action-request.js";
import type { AdminActionRequest } from "./admin-action-request.js";
import { useAdminActionReturnFocus } from "./admin-action-return-focus.js";
import { isAdminDataFresh } from "./admin-data-session.js";
import { useAdminDataSession } from "./admin-entity-context.js";
import type { AdminFormValues } from "./admin-entity-fields.js";
import { isAdminFieldDisabled } from "./admin-entity-fields.js";
import { adminSelectionAtom } from "./admin-entity-model.js";
import type { AdminActionResult } from "./admin-entity-model.js";
import { useAdminFormErrors } from "./admin-form-errors.js";
import { useAdminFormTransition } from "./admin-form-transition.js";
import { AdminProgressStatus } from "./admin-progress-status.js";
import { AdminRegisteredField } from "./admin-registered-field.js";

import styles from "./admin-chrome.module.scss";

const remainingIds = (result: AdminActionResult, ids: readonly string[]) => {
  const failed = result?.failedIds ?? [];
  const targets = new Set(ids);
  if (
    !result ||
    (result.message !== undefined &&
      (typeof result.message !== "string" || result.message.length > 4000)) ||
    !Array.isArray(failed)
  ) {
    throw new Error("Invalid operation result.");
  }
  if (
    failed.length > ids.length ||
    new Set(failed).size !== failed.length ||
    failed.some((id) => !targets.has(id))
  ) {
    throw new Error("Invalid operation result.");
  }
  return [...failed];
};
const ActionFeedback = ({
  busy,
  result,
}: {
  busy: boolean;
  result: AdminActionResult | null;
}) => {
  const { t } = useTranslation("beznyAdmin");
  const partial = Boolean(result?.failedIds?.length);
  const status = partial ? "" : result?.message;
  return (
    <>
      <AdminProgressStatus>
        {busy ? t("chrome.commandPending") : status}
      </AdminProgressStatus>
      {partial && <p role="alert">{result?.message}</p>}
    </>
  );
};
const isReadUnavailable = (request: AdminActionRequest) => {
  const snapshot = request.scope.store.get(request.scope.session.snapshotAtom);
  return (
    snapshot.key === request.key &&
    snapshot.entity === request.scope.entity.key &&
    !isAdminDataFresh(snapshot)
  );
};
const isComplete = (result: AdminActionResult | null) =>
  result !== null && !result.failedIds?.length;

const focusActionResult = (
  button: HTMLButtonElement | null,
  busy: boolean,
  result: AdminActionResult | null
) => {
  if (busy || !result || !button) {
    return;
  }
  const { activeElement, body } = button.ownerDocument;
  if (
    activeElement === body ||
    activeElement === button.closest("[role=dialog]")
  ) {
    button.focus();
  }
};

const ActionForm = ({
  request,
  close,
}: {
  request: AdminActionRequest;
  close: () => void;
}) => {
  const { action, scope } = request;
  const { operation } = action;
  const { t } = useTranslation("beznyAdmin");
  const form = useForm<AdminFormValues>({
    defaultValues: request.inputState.values,
    ...(operation?.input?.resolver
      ? { resolver: operation.input.resolver }
      : {}),
  });
  useWatch({ control: form.control });
  const [targets, setTargets] = useState(scope.ids);
  const available = useAtomValue(
    useMemo(
      () =>
        atom((get) => currentAdminActionScope(request, targets, get) !== null),
      [request, targets]
    )
  );
  const targetSet = new Set(targets);
  const { phase, run } = useAdminFormTransition(request.transition);
  const busy = phase === "submit";
  const eligible = () =>
    !operation?.input?.canSubmit ||
    operation.input.canSubmit({
      record: request.inputContext.record,
      values: form.getValues(),
    });
  const [result, setResult] = useState<AdminActionResult | null>(null);
  const controller = useRef<AbortController | null>(null);
  const complete = isComplete(result);
  const {
    cancelRef,
    pending,
    retry: handleRetry,
    retryRef,
    status,
    submitRef,
    unavailable,
  } = useAdminActionReadRecovery(request, controller, phase !== null);
  const disabled = [
    phase !== null,
    pending,
    unavailable,
    !available,
    complete,
    request.inputState.error,
  ].some(Boolean);
  useEffect(() => {
    focusActionResult(
      complete ? cancelRef.current : submitRef.current,
      busy,
      result
    );
  }, [busy, cancelRef, complete, result, submitRef]);
  const applyErrors = useAdminFormErrors(form, operation?.input, {
    disabled: disabled || form.formState.isSubmitting,
    isCurrent: () =>
      scope.store.get(adminActionRequestAtom) === request &&
      controller.current?.signal.aborted === false,
    record: request.inputContext.record,
  });
  const acceptResult = (response: AdminActionResult) => {
    const failed = remainingIds(response, targets);
    if (failed.length) {
      setTargets(failed);
      if (request.targetSource === "selection") {
        scope.store.set(adminSelectionAtom, {
          entity: scope.entity.key,
          ids: failed,
        });
      }
      setResult({
        failedIds: failed,
        message: response.message ?? t("chrome.commandError"),
      });
    } else if (
      response.message ||
      !isAdminDataFresh(scope.store.get(scope.session.snapshotAtom))
    ) {
      setResult({ message: response.message ?? t("chrome.commandSuccess") });
    } else {
      close();
    }
  };
  const submit = async (values: AdminFormValues) => {
    if (
      !eligible() ||
      request.inputState.error ||
      complete ||
      pending ||
      !operation ||
      scope.store.get(adminActionRequestAtom) !== request
    ) {
      return;
    }
    const current = currentAdminActionScope(request, targets);
    const owner = controller.current;
    if (!current || !owner || owner.signal.aborted) {
      if (isReadUnavailable(request)) {
        return;
      }
      close();
      return;
    }
    form.clearErrors();
    try {
      const response = await scope.session.execute(
        scope.entity.key,
        action.id,
        async (adapterRequest) => {
          const output = await operation.execute(current, values, {
            ...adapterRequest,
            initialRecords: Object.freeze(
              request.inputContext.records.filter((record) =>
                targetSet.has(record.id)
              )
            ),
          });
          remainingIds(output, targets);
          return output;
        },
        operation.affected,
        owner.signal
      );
      if (
        owner.signal.aborted ||
        scope.store.get(adminActionRequestAtom) !== request
      ) {
        return;
      }
      acceptResult(response);
    } catch (error) {
      if (
        !owner.signal.aborted &&
        scope.store.get(adminActionRequestAtom) === request
      ) {
        applyErrors(error, t("chrome.commandError"));
      }
    }
  };
  const submitForm = () => run("submit", () => form.handleSubmit(submit)());
  const start = useEffectEvent(() => {
    void submitForm();
  });
  useEffect(() => {
    const owner = new AbortController();
    controller.current = owner;
    if (!operation?.confirm && !operation?.input) {
      queueMicrotask(() => {
        if (!owner.signal.aborted) {
          start();
        }
      });
    }
    return () => owner.abort();
  }, [operation]);
  return (
    <FormProvider {...form}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submitForm();
        }}
      >
        <fieldset className={styles.fields} disabled={disabled}>
          {!request.inputState.error &&
            operation?.input?.fields.map((field) => (
              <AdminRegisteredField
                key={field.key}
                field={field}
                disabled={isAdminFieldDisabled(field, {
                  record: request.inputContext.record,
                  values: form.getValues(),
                })}
              />
            ))}
        </fieldset>
        {request.inputState.error && (
          <p role="alert">{t("chrome.commandError")}</p>
        )}
        {form.formState.errors.root && (
          <p role="alert">{form.formState.errors.root.message}</p>
        )}
        <ActionFeedback busy={busy} result={result} />
        <AdminActionReadStatus
          busy={busy}
          disabled={pending || form.formState.isSubmitting}
          onRetry={() => run("retry", handleRetry)}
          retryRef={retryRef}
          status={status}
        />
        <div className={styles.actions}>
          {!complete && (
            <Submit
              ref={submitRef}
              disabled={disabled || !eligible()}
              loading={busy}
              variant={action.destructive ? "critical" : "primary"}
            >
              {action.label({
                ...scope,
                ids: targets,
                records: scope.records.filter((record) =>
                  targetSet.has(record.id)
                ),
              })}
            </Submit>
          )}
          <Button
            ref={cancelRef}
            variant="secondary"
            disabled={phase !== null}
            loading={phase === "cancel"}
            onClick={() => run("cancel", close)}
          >
            {t(complete ? "chrome.done" : "chrome.cancel")}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
};
export const AdminActionDialog = () => {
  const [request, setRequest] = useAtom(adminActionRequestAtom);
  const session = useAdminDataSession();
  const snapshot = useAtomValue(session.snapshotAtom);
  const { i18n } = useTranslation("beznyAdmin");
  const returnFocus = useAdminActionReturnFocus(request);
  useEffect(() => {
    if (request && snapshot.key !== request.key) {
      setRequest(null);
    }
  }, [request, setRequest, snapshot.key]);
  useEffect(() => () => setRequest(null), [setRequest]);
  return (
    <Dialog
      open={request !== null}
      onOpenChange={(open) => {
        if (
          !open &&
          (!request || request.scope.store.get(request.transition) === null)
        ) {
          setRequest(null);
        }
      }}
    >
      <DialogContent dir={i18n.dir()} onCloseAutoFocus={returnFocus}>
        <DialogTitle>{request?.action.label(request.scope)}</DialogTitle>
        <DialogDescription>
          {request?.action.operation?.confirm?.(request.scope) ??
            request?.scope.records.map((record) => record.label).join(", ")}
        </DialogDescription>
        {request && (
          <ActionForm
            key={request.id}
            request={request}
            close={() => setRequest(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
