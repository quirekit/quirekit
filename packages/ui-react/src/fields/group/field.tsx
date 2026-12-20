import { Field } from "@ark-ui/react/field";
import { Fieldset } from "@ark-ui/react/fieldset";
import { fieldFeedback, resolveSpaceGap } from "@quirekit/ui/shared";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { FieldLabel } from "../shared/control";
import type { QuireFieldProps, QuireFieldsetProps } from "./types";

/** @param props - Label, feedback and a single control. @returns A connected label and feedback surface. */
export function QuireField({ label, children, id, controlId, width = "100%", required = false, invalid = false,
  disabled, readOnly = false, busy, mixed, description, errorText, busyText, mixedText, disabledReason,
  className, style, meta, renderMessage, ...rest }: QuireFieldProps) {
  const feedback = fieldFeedback({ invalid, busy, disabled, mixed, description, errorText, busyText, mixedText, disabledReason },
    useQuireKitMessages("field"));
  const message = feedback && (renderMessage ? renderMessage(feedback.status) : feedback.message);
  return <Field.Root {...rest} id={controlId ?? id} required={required} invalid={invalid} disabled={disabled}
    readOnly={readOnly} style={{ width, ...style }} aria-busy={busy || undefined}
    className={cx("qk-field", invalid && "qk-field--invalid", disabled && "qk-field--disabled",
      mixed && "qk-field--mixed", busy && "qk-field--busy", className)}>
    <span className="qk-field__header">
      <Field.Label className="qk-field__label">{label}
        {required && <Field.RequiredIndicator className="qk-field__required">*</Field.RequiredIndicator>}
      </Field.Label>
      {meta != null && <span className="qk-field__meta">{meta}</span>}
    </span>
    <FieldLabel.Provider value={label}>
      <Field.Context>{field => {
        if (typeof children !== "function") return children;
        const input = field.getInputProps();
        return children({ status: feedback?.status, controlProps: {
          id: field.ids.control, width: "100%", required, readOnly, disabled: field.disabled, invalid,
          "aria-describedby": input["aria-describedby"], "aria-errormessage": input["aria-errormessage"],
          "aria-invalid": invalid ? "true" : undefined, "data-scope": "field", "data-part": "input"
        } });
      }}</Field.Context>
    </FieldLabel.Provider>
    {feedback?.status === "error" ? <Field.ErrorText className="qk-field__message qk-field__message--error">
      {message}
    </Field.ErrorText> : feedback && <Field.HelperText className={"qk-field__message qk-field__message--" + feedback.status}>
      {feedback.status === "busy" && <span aria-hidden="true" className="qk-field__busy-indicator" />}{message}
    </Field.HelperText>}
  </Field.Root>;
}

/** @param props - Group layout and accessible title. @returns A native fieldset with one feedback channel. */
export function QuireFieldset({ legend, children, width = "100%", appearance = "plain", orientation = "vertical",
  gap = "surfaceCompact", legendHidden = false, disabled = false, invalid = false, description, errorText,
  renderLegend, renderMessage, meta, className, style, ...rest }: QuireFieldsetProps) {
  const text = useQuireKitMessages("fieldset");
  const state = { disabled, invalid, orientation };
  return <Fieldset.Root {...rest} invalid={invalid} disabled={disabled} style={{ width, ...style }}
    className={cx("qk-fieldset", "qk-fieldset--" + appearance, invalid && "qk-fieldset--invalid", disabled && "qk-fieldset--disabled", className)}>
    <Fieldset.Legend className={legendHidden ? "qk-fieldset__legend--hidden" : "qk-fieldset__legend"}>
      {legendHidden ? legend : <span className="qk-fieldset__legend-label">{renderLegend ? renderLegend(state) : legend}</span>}
      {!legendHidden && meta != null && <span className="qk-fieldset__meta">{typeof meta === "function" ? meta(state) : meta}</span>}
    </Fieldset.Legend>
    <div className="qk-fieldset__body">
      {invalid ? <Fieldset.ErrorText className="qk-fieldset__message qk-fieldset__message--error">
        {renderMessage ? renderMessage(state) : errorText ?? text.invalid}
      </Fieldset.ErrorText> : description && <Fieldset.HelperText className="qk-fieldset__message">
        {renderMessage ? renderMessage(state) : description}
      </Fieldset.HelperText>}
      <div style={{ rowGap: resolveSpaceGap(gap), alignItems: "start" }} className={"qk-fieldset__content qk-fieldset__content--" + orientation}>
        {typeof children === "function" ? children(state) : children}
      </div>
    </div>
  </Fieldset.Root>;
}
