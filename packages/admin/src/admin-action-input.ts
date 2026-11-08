import type { AdminFormValues } from "./admin-entity-fields.js";
import { readAdminFormValues } from "./admin-entity-fields.js";
import type {
  AdminActionInput,
  AdminActionInputContext,
} from "./admin-entity-model.js";

export type AdminActionInputState =
  | { values: AdminFormValues; error: false }
  | { values: AdminFormValues; error: true };

const isFormValue = (value: unknown) =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

const observeUnsupportedProjection = async (value: unknown) => {
  try {
    await value;
  } catch {
    // Initialization has already failed; only observe unsupported async completion.
  }
};

/** Initialization errors never become writable empty drafts or expose host diagnostics. */
export const initializeAdminActionInput = (
  input: AdminActionInput | undefined,
  context: AdminActionInputContext
): AdminActionInputState => {
  try {
    if (!input) {
      return { error: false, values: {} };
    }
    const { readValues, ...form } = input;
    const projected = readValues?.(context);
    if (
      projected &&
      typeof projected === "object" &&
      typeof Reflect.get(projected, "then") === "function"
    ) {
      // Reject unsupported async initializers, but observe their rejection safely.
      void observeUnsupportedProjection(projected);
      throw new TypeError("Managed input projection must be synchronous.");
    }
    if (
      readValues &&
      (!projected ||
        typeof projected !== "object" ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(projected)))
    ) {
      throw new TypeError(
        "Managed input projection must return synchronous form values."
      );
    }
    const entries = projected ? Object.entries(projected) : [];
    if (!entries.every(([, value]) => isFormValue(value))) {
      throw new TypeError(
        "Managed input projection must contain flat form values."
      );
    }
    return {
      error: false,
      values: readAdminFormValues(form, Object.fromEntries(entries)),
    };
  } catch {
    return { error: true, values: {} };
  }
};
