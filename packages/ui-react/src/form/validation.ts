import { readFormPath, missingFormValue, normalizeFormFieldPath } from "@quirekit/ui/shared";
import type { FieldValidation, FormState, QuireKitFormContext } from "./types";

/**
 * @param state - Mutable lifecycle bookkeeping for a single form.
 * @param notify - Publish after draft changes.
 * @param api - Access current form configuration and errors.
 * @returns Latest-only validation and mutation paths.
 */
export function createValidation(state: FormState, notify: () => void, api: () => QuireKitFormContext) {
  /** @param path - Canonical field name. @param error - First visible message. */
  function report(path: string, error?: string) {
    const next = { ...state.errors };
    if (error) Object.defineProperty(next, path, { value: error, enumerable: true });
    else delete next[path];
    state.errors = Object.freeze(next);
  }
  /** @param name - Field name. @returns Latest valid result even if a reset interrupted an older request. */
  async function validateField(name: string): Promise<FieldValidation> {
    const path = normalizeFormFieldPath(name);
    const entry = state.fields.get(path);
    const token = Symbol();
    const { values } = state;
    const value = readFormPath(values, path);
    state.pending.set(path, token);
    state.validated.add(path);
    notify();
    let error: string | undefined;
    if (entry && !entry.field.disabled) {
      const { rules, required, label } = entry.field;
      if (required && missingFormValue(value)) error = entry.requiredMessage;
      for (const rule of !rules ? [] : typeof rules === "function" ? [rules] : rules) {
        if (error || state.pending.get(path) !== token) break;
        try {
          const result = await rule(value, { name: path, field: label, label, value, form: values });
          error = result === true ? undefined : result === false ? entry.failure : typeof result === "string" ? result : result[0];
        } catch (reason) {
          if (state.pending.get(path) === token) { api().reportError(reason); error = entry.failure; }
        }
      }
    }
    if (state.pending.get(path) === token) {
      state.pending.delete(path); report(path, error); notify();
    }
    const message = state.errors[path];
    return { valid: !message, errors: message ? [message] : [] };
  }
  /** @param next - Draft after a write. @param validate - Explicit policy or interactive edit. @param target - Explicit target path. */
  function update(next: FormState["values"], validate: boolean | "interactive", target?: string) {
    const previous = state.values;
    state.values = next;
    // Supersede dependent checks now, before a same-turn submit acquires the lock.
    for (const [path, { field }] of state.fields) {
      const direct = target ? target === path || !Object.is(readFormPath(next, path), readFormPath(previous, path)) : true;
      const dependency = field.dependsOn?.some(key => !Object.is(readFormPath(next, key), readFormPath(previous, key)));
      if (!direct && !dependency) continue;
      const pending = state.pending.delete(path);
      const should = validate === "interactive" ? pending || !!state.errors[path] || (field.validateOn ?? api().validateOn) === "change" : validate;
      if ((direct && should) || (dependency && (state.touched.has(path) || state.validated.has(path) || state.errors[path]))) void validateField(path);
    }
    notify();
  }
  return { report, validateField, update };
}
