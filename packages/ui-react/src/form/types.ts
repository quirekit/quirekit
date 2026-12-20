import type { ComponentType, FormHTMLAttributes, ReactNode, Ref } from "react";
import type { QuireKitFieldControlProps, QuireKitFieldStatus, QuireKitFieldsetAppearance, QuireKitFieldsetOrientation } from "@quirekit/ui/shared";

export type QuireKitFormValues = Record<string, unknown>;
export type FormErrors = Record<string, string | undefined>;
export type QuireKitFormRule = (value: unknown, context: { field: string; name: string; label: string; value: unknown; form: QuireKitFormValues }) =>
  boolean | string | readonly string[] | Promise<boolean | string | readonly string[]>;
export type QuireKitFormSubmitHandler = (values: QuireKitFormValues, form: QuireKitFormContext) => unknown | Promise<unknown>;

/** Lifecycle and validation shared by handwritten and schema forms. */
export interface QuireKitFormProps {
  /** Initial/reset baseline, captured once; load another record with resetForm. */
  readonly initialValues?: QuireKitFormValues | undefined;
  /** Awaited application save handler. */
  readonly onSubmit?: QuireKitFormSubmitHandler | undefined;
  /** Disable editing and submission. */
  readonly disabled?: boolean | undefined;
  /** Preserve focus/selection while disallowing field edits. */
  readonly readOnly?: boolean | undefined;
  /** Default field validation timing. */
  readonly validateOn?: QuireKitFormValidateOn | undefined;
  /** Focus the first mounted actionable error after failed submission. */
  readonly focusOnError?: boolean | undefined;
}

/** Field path, validation rules and editing policy within the enclosing form. */
export interface QuireKitFormFieldProps {
  /** VeeValidate path, including nested objects and array indices. */
  readonly name: string;
  /** Visible, accessible field label. */
  readonly label: string;
  /** Optional stable field id. */
  readonly id?: string | undefined;
  /** Help text displayed without errors. */
  readonly description?: string | undefined;
  /** Reason an explicitly disabled field cannot be edited. */
  readonly disabledReason?: string | undefined;
  /** Width of the field; defaults to its container width. */
  readonly width?: string | number | undefined;
  /** Enforce a nonempty value, including true for required booleans. */
  readonly required?: boolean | undefined;
  /** Field-specific required feedback; defaults to the language pack's message naming the label. */
  readonly requiredMessage?: string | undefined;
  /** Function rules evaluated sequentially, stopping on the first error. */
  readonly rules?: QuireKitFormRule | readonly QuireKitFormRule[] | undefined;
  /** Explicit dependencies revalidated after interaction. */
  readonly dependsOn?: readonly string[] | undefined;
  /** Override form-level validation timing. */
  readonly validateOn?: QuireKitFormValidateOn | undefined;
  /** Skip field-level validation and editing. */
  readonly disabled?: boolean | undefined;
  /** Prevent editing while continuing to validate. */
  readonly readOnly?: boolean | undefined;
  /** Preserve draft on unmount; true by default. */
  readonly keepValueOnUnmount?: boolean | undefined;
}
/** Trusted condition evaluated against the single form values authority. */
export type QuireKitSchemaCondition = boolean | ((values: QuireKitFormValues) => boolean);
/** Built-in standard control names; consumers can add explicit registry keys. */
export type QuireKitSchemaBuiltinControl = "input" | "textarea" | "number" | "select" | "checkbox" | "switch";

/** A registered field, with trusted presentation configuration. */
export interface QuireKitSchemaField extends Omit<QuireKitFormFieldProps, "disabled" | "readOnly"> {
  /** Stable render identity, defaulting to the field path. */
  readonly key?: string | undefined;
  /** Built-in or explicitly registered control. A named field slot overrides it. */
  readonly control: QuireKitSchemaBuiltinControl | (string & {});
  /** Extra control options; canonical model/state bindings take priority. */
  readonly props?: Readonly<Record<string, unknown>> | undefined;
  /** False unmounts the field while preserving its draft by default. */
  readonly visible?: QuireKitSchemaCondition | undefined;
  /** Skip field validation and editing, including inherited group disablement. */
  readonly disabled?: QuireKitSchemaCondition | undefined;
  /** Disallow editing while continuing validation. */
  readonly readOnly?: QuireKitSchemaCondition | undefined;
}

/** A semantic fieldset; it never creates a nested native form. */
export interface QuireKitSchemaGroup {
  /** Stable, sibling-unique identity independent of ordering. */
  readonly key: string;
  /** Accessible group name. */
  readonly legend: string;
  /** Hide the visible legend while preserving the group name. */
  readonly legendHidden?: boolean | undefined;
  /** Optional group-level guidance. */
  readonly description?: string | undefined;
  /** Reuse the existing plain/outline Fieldset appearance. */
  readonly appearance?: QuireKitFieldsetAppearance | undefined;
  /** Fieldset's responsive field arrangement. */
  readonly orientation?: QuireKitFieldsetOrientation | undefined;
  /** Ordered nested groups and fields. */
  readonly children: readonly QuireKitSchemaNode[];
  /** Hide/unmount the whole group, preserving field drafts. */
  readonly visible?: QuireKitSchemaCondition | undefined;
  /** Inherited field disablement and validation exclusion. */
  readonly disabled?: QuireKitSchemaCondition | undefined;
  /** Inherited editing restriction. */
  readonly readOnly?: QuireKitSchemaCondition | undefined;
}

/** The deliberately small field/group tree grammar. */
export type QuireKitSchemaNode = QuireKitSchemaField | QuireKitSchemaGroup;

/** Explicit custom component adapter; no component-path or expression evaluation. */
export interface QuireKitSchemaControl {
  /** Trusted React component implementing the accessible control contract. */
  readonly component: ComponentType<any>;
  /** Controlled model prop, default value. */
  readonly modelProp?: string | undefined;
  /** Emitted update event, default onValueChange. */
  readonly updateEvent?: string | undefined;
  /** Convert stored data to the component model; never modifies the draft. */
  readonly toControl?: ((value: unknown) => unknown) | undefined;
  /** Convert an emitted model into stored data. */
  readonly fromControl?: ((value: unknown) => unknown) | undefined;
}
/** Per-instance allowlist of component adapters. */
export type QuireKitSchemaRegistry = Readonly<Record<string, QuireKitSchemaControl>>;

/** Config-driven form inputs, sharing the handwritten form lifecycle. */
export interface QuireKitSchemaFormProps extends QuireKitFormProps {
  /** Trusted field/group tree with stable identities. */
  readonly fields: readonly QuireKitSchemaNode[];
  /** Per-instance component adapters, overriding built-ins with the same key. */
  readonly registry?: QuireKitSchemaRegistry | undefined;
}

/** Path-named slot context; QuireFormField still owns label and validation. */
export interface QuireKitSchemaFieldSlotProps extends QuireKitFormFieldSlotProps<unknown> {
  /** The original field definition. */
  readonly field: QuireKitSchemaField;
  /** Existing form context for cross-field custom interactions. */
  readonly form: QuireKitFormContext;
}

export type QuireKitFormValidateOn = "blur" | "change" | "submit";
export type FormValidation = { valid: boolean; errors: FormErrors; values: QuireKitFormValues };
export type FieldValidation = { valid: boolean; errors: string[] };
export type FormReset = { values?: QuireKitFormValues; errors?: FormErrors; touched?: Record<string, boolean>; submitCount?: number };
export type FormMeta = { dirty: boolean; touched: boolean; valid: boolean; pending: boolean; initialValues: QuireKitFormValues };
export type FieldMeta = Omit<FormMeta, "initialValues"> & { initialValue: unknown; validated: boolean; required: boolean };

/** One independent draft and its submission lifecycle. */
export interface QuireKitFormContext {
  /** Current immutable draft. */
  readonly values: QuireKitFormValues;
  /** Current path errors. */
  readonly errors: FormErrors;
  /** Form status. */
  readonly meta: FormMeta;
  /** Validation or persistence holds the edit lock. */
  readonly isSubmitting: boolean;
  /** At least one field has pending rules. */
  readonly isValidating: boolean;
  /** Number of submission attempts. */
  readonly submitCount: number;
  /** Latest request error. */
  readonly submitError: string | undefined;
  /** Disable fields and submission. */
  readonly disabled: boolean;
  /** Disallow edits without skipping validation. */
  readonly readOnly: boolean;
  /** Default validation timing. */
  readonly validateOn: QuireKitFormValidateOn;
  /** Programmatically set a nested value. */
  setFieldValue: (name: string, value: unknown, validate?: boolean) => boolean;
  /** Merge a partial object. */
  setValues: (values: QuireKitFormValues, validate?: boolean) => boolean;
  /** Apply server errors. */
  setErrors: (errors: FormErrors) => void;
  /** Set or clear one error. */
  setFieldError: (path: string, error?: string | string[]) => void;
  /** Mark user interaction. */
  setFieldTouched: (path: string, touched: boolean) => void;
  /** Validate mounted fields. */
  validate: () => Promise<FormValidation>;
  /** Validate a single path. */
  validateField: (name: string) => Promise<FieldValidation>;
  /** Validate and save a stable snapshot. */
  submit: (event?: Pick<Event, "preventDefault" | "stopPropagation">) => Promise<void>;
  /** Reset the baseline unless saving. */
  resetForm: (state?: FormReset, options?: { force?: boolean }) => boolean;
  /** Focus the first editable invalid control. */
  focusFirstError: () => Promise<void>;
  /** Report a service failure. */
  reportError: (error: unknown) => void;
}
export type QuireKitFormSlotProps = QuireKitFormContext;
export type FormRegion = ReactNode | ((form: QuireKitFormContext) => ReactNode);

/** Form-level native attributes and render callbacks. */
export interface QuireFormProps extends QuireKitFormProps, Omit<FormHTMLAttributes<HTMLFormElement>, "onSubmit" | "onError" | "onReset" | "children"> {
  /** Fields and groups. */
  children?: FormRegion;
  /** Imperative lifecycle. */
  ref?: Ref<QuireKitFormContext>;
  /** Actions inside the same form. */
  actions?: FormRegion;
  /** Request error presentation. */
  renderError?: (form: QuireKitFormContext) => ReactNode;
  /** Invalid attempt. */
  onInvalidSubmit?: (errors: FormErrors) => void;
  /** Successfully saved data. */
  onSuccess?: (values: QuireKitFormValues) => void;
  /** Request or rule failure. */
  onError?: (error: unknown) => void;
  /** Successful reset. */
  onReset?: () => void;
}
export type QuireKitFormControlProps<T = string> = QuireKitFieldControlProps & { name: string; value: T; onValueChange: (value: T) => void };

/** Field render state. */
export interface QuireKitFormFieldSlotProps<T = string> {
  /** Spread over a controlled input. */
  controlProps: QuireKitFormControlProps<T>;
  /** Current value before presentation defaults. */
  value: T | undefined;
  /** Update the draft. */
  setValue: (value: T) => void;
  /** Notify the whole-control blur boundary. */
  handleBlur: () => void;
  /** Run this field's rules. */
  validate: () => Promise<FieldValidation>;
  /** Field status. */
  meta: FieldMeta;
  /** Highest priority error. */
  errorMessage: string | undefined;
  /** Visible feedback state. */
  status: QuireKitFieldStatus | undefined;
}
export type QuireKitFormFieldFeedbackSlotProps<T = string> = Pick<QuireKitFormFieldSlotProps<T>, "value" | "meta" | "errorMessage" | "status">;

/** Handwritten field. */
export interface QuireFormFieldProps<T = string> extends QuireKitFormFieldProps {
  /** Controlled input. */
  children: (field: QuireKitFormFieldSlotProps<T>) => ReactNode;
  /** Extra label information. */
  meta?: ReactNode | ((field: QuireKitFormFieldFeedbackSlotProps<T>) => ReactNode);
  /** Feedback presentation. */
  renderMessage?: (field: QuireKitFormFieldFeedbackSlotProps<T>) => ReactNode;
}

/** Configured tree with explicit overrides. */
export interface QuireSchemaFormProps extends QuireFormProps, QuireKitSchemaFormProps {
  /** Optional per-path renderers. */
  renderFields?: Record<string, (field: QuireKitSchemaFieldSlotProps) => ReactNode>;
}
export type Registration = { field: QuireKitFormFieldProps; requiredMessage: string; failure: string };
export type FormState = {
  values: QuireKitFormValues; initial: QuireKitFormValues; errors: FormErrors; touched: Set<string>; validated: Set<string>;
  pending: Map<string, symbol>; fields: Map<string, Registration>; locked: boolean; count: number; failure?: string | undefined;
};
