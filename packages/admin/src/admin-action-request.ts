import { atom } from "jotai";
import type { Getter, PrimitiveAtom } from "jotai";

import { initializeAdminActionInput } from "./admin-action-input.js";
import type { AdminActionInputState } from "./admin-action-input.js";
import { isAdminDataFresh } from "./admin-data-snapshot.js";
import type {
  AdminActionInputContext,
  AdminActionScope,
  AdminEntityAction,
} from "./admin-entity-model.js";
import { adminSelectionAtom } from "./admin-entity-model.js";
import type { AdminFormTransition } from "./admin-form-transition.js";
import { readAdminNativeActionOrigin } from "./admin-native-action-origin.js";
import { readAdminNativeRowOrigin } from "./admin-native-row-origin.js";

export type AdminActionTargetSource = "record" | "selection" | "explicit";
export type AdminActionReturnFocus =
  | HTMLElement
  | null
  | (() => HTMLElement | null);

let actionRequestSequence = 0;

export interface AdminActionRequest {
  id: number;
  action: AdminEntityAction;
  targetSource: AdminActionTargetSource;
  scope: AdminActionScope;
  key: string;
  returnFocus: AdminActionReturnFocus;
  inputContext: AdminActionInputContext;
  inputState: AdminActionInputState;
  transition: PrimitiveAtom<AdminFormTransition | null>;
}
export const adminActionRequestAtom = atom<AdminActionRequest | null>(null);
export const currentAdminActionScope = (
  request: AdminActionRequest,
  ids: readonly string[],
  get: Getter = request.scope.store.get
): AdminActionScope | null => {
  const { scope, action } = request;
  const snapshot = get(scope.session.snapshotAtom);
  if (
    snapshot.key !== request.key ||
    snapshot.entity !== scope.entity.key ||
    !isAdminDataFresh(snapshot)
  ) {
    return null;
  }
  const targets = new Set(ids);
  const records = get(scope.entity.records).filter((record) =>
    targets.has(record.id)
  );
  if (records.length !== ids.length) {
    return null;
  }
  if (request.targetSource === "selection") {
    const selection = get(adminSelectionAtom);
    if (
      selection?.entity !== scope.entity.key ||
      selection.ids.length !== ids.length ||
      !selection.ids.every((id) => targets.has(id))
    ) {
      return null;
    }
  }
  const current = { ...scope, ids, records };
  if (
    (action.enabled && !get(action.enabled)) ||
    (action.isAvailable && !action.isAvailable(current))
  ) {
    return null;
  }
  return current;
};
const captureActionOrigin = (
  scope: AdminActionScope,
  targetSource: AdminActionTargetSource
) => {
  const active = document.activeElement;
  const nativeOrigin =
    active instanceof HTMLElement
      ? readAdminNativeActionOrigin(active, scope.session)
      : undefined;
  const nativeRowOrigin =
    targetSource === "explicit"
      ? undefined
      : readAdminNativeRowOrigin(scope.session, scope.ids);
  // Preserve legacy custom-row capture only when no registered native menu owns the invocation.
  const row =
    nativeRowOrigin === undefined &&
    targetSource !== "explicit" &&
    active instanceof HTMLElement &&
    active.closest('[role="menu"]')
      ? [...document.querySelectorAll<HTMLElement>("[data-selection-id]")].find(
          (element) => element.dataset.selectionId === scope.ids[0]
        )
      : null;
  return (
    nativeOrigin ??
    nativeRowOrigin ??
    row ??
    (active instanceof HTMLElement ? active : null)
  );
};

export const requestAdminAction = (
  action: AdminEntityAction,
  scope: AdminActionScope,
  targetSource: AdminActionTargetSource = action.target,
  returnFocus?: AdminActionReturnFocus
) => {
  if (scope.store.get(adminActionRequestAtom)) {
    return;
  }
  const snapshot = scope.store.get(scope.session.snapshotAtom);
  const records = scope.ids.map((id) =>
    snapshot.items.find((item) => item.id === id)
  );
  if (!isAdminDataFresh(snapshot) || records.some((record) => !record)) {
    return;
  }
  const captured = Object.freeze(
    records.filter((record) => record !== undefined)
  );
  const inputContext = Object.freeze({
    record: captured.length === 1 ? captured[0]?.data : undefined,
    records: captured,
  });
  actionRequestSequence += 1;
  const request: AdminActionRequest = {
    action,
    id: actionRequestSequence,
    inputContext,
    inputState: { error: false, values: {} },
    key: snapshot.key,
    returnFocus: returnFocus ?? captureActionOrigin(scope, targetSource),
    scope,
    targetSource,
    transition: atom<AdminFormTransition | null>(null),
  };
  if (!currentAdminActionScope(request, scope.ids)) {
    return;
  }
  request.inputState = initializeAdminActionInput(
    action.operation?.input,
    inputContext
  );
  // User callbacks may synchronously revoke authority or open a different request.
  if (
    !scope.store.get(adminActionRequestAtom) &&
    currentAdminActionScope(request, scope.ids) &&
    !scope.store.get(adminActionRequestAtom)
  ) {
    scope.store.set(adminActionRequestAtom, request);
  }
};
