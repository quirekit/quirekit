import { readFormPath, normalizeFormFieldPath } from "@quirekit/ui/shared";
import { createContext, useContext, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState } from "react";
import { withRef } from "../shared/react";
import { QuireField } from "../fields/group/field";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import { createForm } from "./controller";
import type { FormRegion, QuireFormProps, QuireFormFieldProps, QuireKitFormContext } from "./types";

const Form = createContext<{ controller: ReturnType<typeof createForm>; form: QuireKitFormContext } | null>(null);

/** @returns The enclosing form with current values and stable mutation functions. */
export function useQuireForm() {
  const context = useContext(Form);
  if (!context) throw new Error("useQuireForm requires a QuireForm ancestor.");
  return context.form;
}

/** @param props - Native form attributes and lifecycle. @returns An independent form and its live actions. */
export const QuireForm = /* @__PURE__ */ withRef(function QuireForm(props: QuireFormProps) {
  const { initialValues, onSubmit, onSuccess, onError, onReset, onInvalidSubmit, focusOnError, ref, className, actions, children,
    renderError, validateOn = "blur", disabled = false, readOnly = false, ...attrs } = props;
  if (useContext(Form)) throw new Error("QuireForm cannot be nested. Use QuireFieldset for groups.");
  const root = useRef<HTMLFormElement>(null);
  const text = useQuireKitMessages("form");
  const [, render] = useReducer(version => version + 1, 0);
  const [controller] = useState(() => createForm(props, () => root.current, render, text.submitFailed));
  useLayoutEffect(() => { controller.sync(props, text.submitFailed); });
  useImperativeHandle(ref, () => controller.api, [controller]);
  const form = { ...controller.api, disabled, readOnly, validateOn };
  /** @param region - Optional host content. @returns Rendered form section. */
  const slot = (region: FormRegion) => typeof region === "function" ? region(form) : region;
  return <Form.Provider value={{ form, controller }}>
    <form ref={root} {...attrs} noValidate className={cx("qk-form", className)} aria-busy={form.isSubmitting || undefined}
      onSubmit={e => { void form.submit(e); }} onReset={e => { e.preventDefault(); form.resetForm(); }}>
      {slot(children)}
      {form.submitError && <div className="qk-form__error" role="alert">{renderError ? renderError(form) : form.submitError}</div>}
      {actions != null && <div className="qk-form__actions">{slot(actions)}</div>}
    </form>
  </Form.Provider>;
});

/** @param props - Named field and control renderer. @returns A labelled compound blur boundary. */
export function QuireFormField<T = string>(props: QuireFormFieldProps<T>) {
  const { name, label, id, description, disabledReason, required = false, children, width = "100%", meta, renderMessage } = props;
  const text = useQuireKitMessages("formField");
  const path = normalizeFormFieldPath(name);
  const context = useContext(Form);
  if (!context) throw new Error("QuireFormField requires a QuireForm ancestor.");
  const { controller, form } = context;
  const disabled = !!props.disabled || form.disabled;
  const readOnly = !!props.readOnly || form.readOnly || form.isSubmitting;
  const entry = { field: { ...props, disabled }, requiredMessage: props.requiredMessage ?? text.required(label), failure: text.validationFailed };
  useLayoutEffect(() => controller.register(path, entry), [path, controller]);
  useLayoutEffect(() => { controller.configure(path, entry); });
  const value = readFormPath(form.values, path) as T | undefined;
  const errorMessage = disabled ? undefined : form.errors[path];
  const feedback = { value, errorMessage, meta: { ...controller.metadata(path), required }, status: undefined };
  /** Validate when focus leaves all controls in the field. */
  function handleBlur() {
    if (disabled || controller.api.isSubmitting) return;
    form.setFieldTouched(path, true);
    if ((props.validateOn ?? form.validateOn) === "blur" || errorMessage) void form.validateField(path);
  }
  /** @param next - Requested control value. */
  function setValue(next: T) { controller.edit(path, next); }
  return <QuireField {...(id && { controlId: id })} label={label} width={width} required={required} disabled={disabled}
    readOnly={readOnly} description={description} disabledReason={disabledReason} invalid={!!errorMessage}
    errorText={errorMessage} busy={feedback.meta.pending} data-form-field={path}
    onBlur={e => { if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) handleBlur(); }}
    meta={typeof meta === "function" ? meta(feedback) : meta}
    {...(renderMessage && { renderMessage: status => renderMessage({ ...feedback, status }) })}>
    {visual => <div data-form-control="" className="qk-form__control">
      {children({ ...feedback, status: visual.status, handleBlur, validate: () => form.validateField(path), setValue,
        controlProps: { ...visual.controlProps, name, value: (value ?? "") as T, onValueChange: setValue } })}
    </div>}
  </QuireField>;
}
