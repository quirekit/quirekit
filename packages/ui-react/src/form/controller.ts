import { focusFormError, normalizeFormFieldPath as normalize, readFormPath } from "@quirekit/ui/shared";
import { merge, equal, write } from "./values";
import { createValidation } from "./validation";
import type { FormState, QuireFormProps, QuireKitFormContext, Registration } from "./types";

/**
 * @param initial - Initial form configuration.
 * @param root - Current native form.
 * @param notify - Request a new context snapshot.
 * @param failure - Localized service failure.
 * @returns Stable imperative API and field registration.
 */
export function createForm(initial: QuireFormProps, root: () => HTMLFormElement | null, notify: () => void, failure: string) {
  let props = initial;
  const values = merge({}, props.initialValues ?? {});
  const state: FormState = { values, initial: values, errors: {}, pending: new Map(), fields: new Map(),
    touched: new Set(), validated: new Set(), locked: false, count: 0 };
  const { validateField, update, report } = createValidation(state, notify, () => api);
  const api: QuireKitFormContext = {
    get values() { return state.values; },
    get errors() { return state.errors; },
    get isSubmitting() { return state.locked; },
    get isValidating() { return !!state.pending.size; },
    get submitCount() { return state.count; },
    get submitError() { return state.failure; },
    get disabled() { return !!props.disabled; },
    get readOnly() { return !!props.readOnly; },
    get validateOn() { return props.validateOn ?? "blur"; },
    get meta() {
      return { dirty: !equal(state.values, state.initial), pending: !!state.pending.size, touched: !!state.touched.size,
        valid: !Object.keys(state.errors).length, initialValues: state.initial };
    },
    setFieldValue: (name, value, validate = true) => {
      if (state.locked) return false;
      update(write(state.values, name, value), validate, normalize(name));
      return true;
    },
    setValues: (data, validate = true) => {
      if (state.locked) return false;
      update(merge(state.values, data), validate);
      return true;
    },
    setFieldTouched: (path, touched) => {
      if (touched) state.touched.add(normalize(path));
      else state.touched.delete(normalize(path));
      notify();
    },
    setFieldError: (name, error) => {
      const path = normalize(name);
      state.pending.delete(path);
      report(path, Array.isArray(error) ? error[0] : error);
      notify();
    },
    setErrors: errors => { for (const [path, message] of Object.entries(errors)) api.setFieldError(path, message); },
    validateField,
    validate: async () => {
      await Promise.all([...state.fields.keys()].map(validateField));
      return { valid: Object.keys(state.errors).length === 0, errors: state.errors, values: state.values };
    },
    focusFirstError: async () => {
      // Wait for the read-only save surface to relinquish its controls.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      focusFormError(root() ?? undefined, state.errors);
    },
    reportError: error => {
      state.failure = error instanceof Error ? error.message : typeof error === "string" ? error : failure;
      notify(); props.onError?.(error);
    },
    submit: async event => {
      event?.preventDefault(); event?.stopPropagation();
      if (state.locked || props.disabled) return;
      state.locked = true;
      state.failure = undefined;
      state.count++;
      for (const path of state.fields.keys()) state.touched.add(path);
      notify();
      try {
        const result = await api.validate();
        if (!root()) return;
        if (!result.valid) props.onInvalidSubmit?.(state.errors);
        else {
          await props.onSubmit?.(result.values, api);
          if (root() && !Object.keys(state.errors).length && !state.failure) props.onSuccess?.(result.values);
        }
      } catch (error) { if (root()) api.reportError(error); }
      finally {
        state.locked = false;
        notify();
        if (props.focusOnError !== false && Object.keys(state.errors).length) await api.focusFirstError();
      }
    },
    resetForm: (next, options) => {
      if (state.locked) return false;
      state.pending.clear(); state.validated.clear();
      state.initial = next?.values ? merge(options?.force ? {} : state.initial, next.values) : state.initial;
      state.values = state.initial;
      state.count = next?.submitCount ?? 0;
      state.failure = undefined;
      state.errors = {};
      state.touched.clear();
      for (const [key, touched] of Object.entries(next?.touched ?? {})) if (touched) state.touched.add(normalize(key));
      if (next?.errors) api.setErrors(next.errors);
      notify(); props.onReset?.();
      return true;
    }
  };
  /** @param name - Field name. @param next - Updated policy and language. */
  function configure(name: string, next: Registration) {
    const previous = state.fields.get(name);
    state.fields.set(name, next);
    // Each registration already includes the form state for this commit. The parent effect runs later.
    if (next.field.disabled) {
      if (state.errors[name] || state.pending.has(name)) api.setFieldError(name);
    } else if (previous && (previous.field.disabled !== next.field.disabled || previous.field.required !== next.field.required ||
      previous.requiredMessage !== next.requiredMessage) && state.validated.has(name) && !state.locked) void validateField(name);
  }
  /** @param path - Normalized path. @param entry - Initial rules. @returns Scoped unregister action. */
  function register(path: string, entry: Registration) {
    if (!path || state.fields.has(path)) throw new Error('Duplicate or empty QuireFormField name "' + path + '".');
    configure(path, entry);
    return () => {
      const remove = state.fields.get(path)?.field.keepValueOnUnmount === false;
      state.fields.delete(path);
      state.pending.delete(path);
      state.validated.delete(path);
      state.touched.delete(path);
      report(path);
      // A StrictMode effect replay or immediate remount must not erase the draft.
      queueMicrotask(() => {
        if (!root() || state.fields.has(path)) return;
        if (remove && !state.locked) state.values = write(state.values, path, undefined, true);
        notify();
      });
    };
  }
  /** @param path - Field identity. @param value - New draft from the control. */
  function edit(path: string, value: unknown) {
    const field = state.fields.get(path)?.field;
    if (!field || api.disabled || api.readOnly || state.locked || field.disabled || field.readOnly) return;
    update(write(state.values, path, value), "interactive", path);
  }
  /** @param path - Form path. @returns Read-only rendering metadata. */
  function metadata(path: string) {
    const initialValue = readFormPath(state.initial, path);
    return { touched: state.touched.has(path), dirty: !equal(initialValue, readFormPath(state.values, path)), initialValue,
      valid: !state.errors[path], pending: state.pending.has(path), validated: state.validated.has(path) };
  }
  /** @param next - Last committed host props. @param message - Current localized request error. */
  function sync(next: QuireFormProps, message: string) {
    props = next;
    failure = message;
  }
  return { api, register, configure, edit, metadata, sync };
}
