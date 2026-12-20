import { Editable } from "@ark-ui/react/editable";
import { useId, useRef } from "react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControl } from "../shared/control";
import type { QuireEditableProps } from "./types";

/** @param props - Activation, draft and commit policies. @returns An inline preview and its editable input. */
export function QuireEditable(props: QuireEditableProps) {
  const { field } = useControl();
  const { label, defaultValue = "", defaultEdit = false, hideLabel, description, errorText, placeholder, className,
    variant = "plain", controls = true, activationMode, submitMode = "both", autoResize = false, selectOnFocus = true,
    disabled = field?.disabled ?? false, readOnly = field?.readOnly ?? false, required = field?.required ?? false,
    invalid = field?.invalid ?? false, renderPreview, renderControls, onValueChange, onValueCommit, onValueRevert, onEditChange,
    ...rest } = props;
  const text = useQuireKitMessages("editable");
  const showControls = controls && !readOnly;
  // Plain text keeps one way in: its icon, or the text itself once the host removes the actions.
  const activation = activationMode ?? (variant === "plain" && controls ? "none" : "click");
  const passive = variant === "plain" && activation === "none";
  const message = invalid ? errorText ?? text.invalid : description;
  const id = useId();
  const actions = useRef<HTMLDivElement>(null);
  const help = message ? id : undefined;
  return <Editable.Root {...rest} className={cx("qk-editable", className)} data-variant={variant}
    defaultValue={defaultValue} defaultEdit={defaultEdit} activationMode={activation} submitMode={submitMode}
    autoResize={autoResize} selectOnFocus={selectOnFocus} placeholder={placeholder ?? (passive ? { edit: "", preview: text.empty } : text.placeholder)}
    disabled={disabled} readOnly={readOnly} required={required} invalid={invalid}
    onInteractOutside={event => {
      // Ark recognizes its own action triggers. A custom button also owns the draft until its click runs.
      const target = event.detail.target;
      if (renderControls && target instanceof Node && actions.current?.contains(target)) event.preventDefault();
    }}
    translations={{ edit: text.edit(label), submit: text.submit(label), cancel: text.cancel(label), input: label }}
    onValueChange={details => onValueChange?.(details.value)} onValueCommit={details => onValueCommit?.(details.value)}
    onValueRevert={details => onValueRevert?.(details.value)} onEditChange={details => onEditChange?.(details.edit)}>
    <Editable.Label className="qk-editable__label" data-hidden={hideLabel ? "" : undefined}>{label}</Editable.Label>
    <Editable.Context>{api => <div className="qk-editable__row"
      data-preview={!api.editing && showControls ? (renderControls ? "custom" : "inline") : undefined}>
      <Editable.Area className="qk-editable__area" data-autoresize={autoResize ? "" : undefined}>
        <Editable.Preview className="qk-editable__preview" aria-describedby={help}
          {...(passive ? { tabIndex: -1, "aria-label": api.valueText } : {})}
          data-interactive={!disabled && !readOnly && activation !== "none" ? "" : undefined}>
          {renderPreview ? renderPreview(api) : api.valueText}
        </Editable.Preview>
        <Editable.Input className="qk-editable__input" aria-describedby={help} />
      </Editable.Area>
      {showControls && <Editable.Control ref={actions} className="qk-editable__controls" data-default={renderControls ? undefined : ""}>
        {renderControls ? renderControls(api) : api.editing ? <>
          <Editable.SubmitTrigger className="qk-editable__action"><QuireIcon name="check" size={16} /></Editable.SubmitTrigger>
          <Editable.CancelTrigger className="qk-editable__action"><QuireIcon name="close" size={16} /></Editable.CancelTrigger>
        </> : <Editable.EditTrigger className="qk-editable__action"><QuireIcon name="inkPen" size={16} /></Editable.EditTrigger>}
      </Editable.Control>}
    </div>}</Editable.Context>
    {message && <p id={id} className="qk-editable__message" data-invalid={invalid ? "" : undefined}
      role={invalid ? "alert" : undefined}>{message}</p>}
  </Editable.Root>;
}
