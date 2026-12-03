import { atom, useAtomValue, useStore } from "jotai";
import type { PrimitiveAtom } from "jotai";
import { useCallback, useMemo } from "react";

import { useAdminFormLifetime } from "./admin-form-lifetime.js";

export type AdminFormTransition =
  | "submit"
  | "cancel"
  | "retry"
  | `field:${string}`;

/** One synchronous transition lock shared by buttons, native submits and commands. */
export const useAdminFormTransition = (
  provided?: PrimitiveAtom<AdminFormTransition | null>
) => {
  const local = useMemo(() => atom<AdminFormTransition | null>(null), []);
  const state = provided ?? local;
  const phase = useAtomValue(state);
  const store = useStore();
  const isAlive = useAdminFormLifetime();
  const isIdle = useCallback(
    () => isAlive() && store.get(state) === null,
    [isAlive, state, store]
  );
  const run = useCallback(
    async (
      next: AdminFormTransition,
      operation: () => void | Promise<void>
    ) => {
      if (!isIdle()) {
        return;
      }
      store.set(state, next);
      try {
        await operation();
      } catch (error) {
        store.set(state, null);
        throw error;
      }
      store.set(state, null);
    },
    [isIdle, state, store]
  );
  return { isIdle, phase, run };
};
