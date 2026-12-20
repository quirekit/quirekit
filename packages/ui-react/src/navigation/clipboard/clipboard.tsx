import { Clipboard } from "@ark-ui/react/clipboard";
import { defaultControlSize } from "@quirekit/ui/shared";
import { useId } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { QuireIconButton } from "../../button/button";
import { cx } from "../../shared/classes";
import type { QuireClipboardProps } from "./types";
import { useClipboardAction } from "./use-clipboard-action";

/** @param props - Copy source, content and notifications. @returns A clipboard control with confirmed live feedback. */
export const QuireClipboard = /* @__PURE__ */ withRef(function QuireClipboard(props: QuireClipboardProps) {
  const {
    value, getValue, ownerDocument, externalFeedbackId, label, target, mode = "input", size = defaultControlSize, variant = "outline", timeout = 2000, disabled = false,
    onStatusChange, onCopyError, renderContent, renderTrigger, renderControl, className, ...root
  } = props;
  const text = useQuireKitMessages("clipboard");
  const inputId = "qk-clipboard-" + useId() + "-input";
  const feedbackId = externalFeedbackId || inputId + "-feedback";
  const { copy: write, ...feedback } = useClipboardAction(() => value);
  const state = { value, ...feedback };
  const unavailable = disabled || (!getValue && !value);
  const describedBy = state.error ? feedbackId : undefined;

  /** The live button stays focused during a pending write, including retries. */
  function copy(): void {
    if (unavailable) return;
    void write({
      readValue: () => getValue?.() ?? value, timeout, ownerDocument,
      onSuccess: () => onStatusChange?.({ copied: true }), onError: details => onCopyError?.(details)
    });
  }

  const inline = mode === "inline";
  const inlineAction = inline || (mode === "text" && !props.variant && !renderTrigger);
  const Container = inline ? "span" : "div";
  const actionLabel = state.copied ? text.copiedTarget(target ?? label) : text.copyTarget(target ?? label);
  const action = {
    "aria-describedby": describedBy, "data-copied": state.copied ? "" : undefined,
    "aria-disabled": state.copying || undefined, disabled: unavailable, onClick: copy
  };
  const trigger = renderControl ? null : renderTrigger ? renderTrigger(state) : <>
    <QuireIcon name={state.copied ? "check" : "copy"} size={size === "xl" ? 20 : 16} />
    {mode !== "icon" && !inlineAction && <span className="qk-clipboard__labels" aria-hidden="true">
      <span data-hidden={state.copied ? "" : undefined}>{text.copy}</span>
      <span data-hidden={state.copied ? undefined : ""}>{text.copied}</span>
    </span>}
  </>;

  return <Clipboard.Root {...root} asChild value={value} ids={{ input: inputId }}
    className={cx("qk-clipboard", "qk-clipboard--" + size, inline && "qk-clipboard--inline", className)}
    data-copied={state.copied ? "" : undefined} aria-busy={state.copying || undefined}>
    <Container>
      {label && (mode === "input" && !renderContent
        ? <Clipboard.Label className="qk-clipboard__label">{label}</Clipboard.Label>
        : <span className="qk-clipboard__label">{label}</span>)}
      <Clipboard.Control asChild className="qk-clipboard__control">
        <Container>
          {!inline && mode !== "icon" && (renderContent ? renderContent(state) : mode === "input"
            ? <input id={inputId} value={value} readOnly className="qk-clipboard__input"
              aria-label={label ?? text.content} onFocus={event => event.currentTarget.select()} />
            : <Clipboard.ValueText className="qk-clipboard__text" />)}
          {renderControl ? renderControl({ ...state, copy, disabled: unavailable, describedBy })
            : inlineAction ? <QuireIconButton {...action} inline label={actionLabel} color={state.copied ? "success" : "neutral"}>{trigger}</QuireIconButton>
            : <button {...action} type="button" aria-label={actionLabel} className="qk-clipboard__trigger"
                data-variant={variant} data-icon-only={mode === "icon" ? "" : undefined}>{trigger}</button>}
        </Container>
      </Clipboard.Control>
      {!externalFeedbackId && <span id={feedbackId} className={state.error ? "qk-clipboard__error" : "sr-only"} role="status" aria-live="polite">
        {state.error ? text.error : state.copied ? text.copied : ""}
      </span>}
    </Container>
  </Clipboard.Root>;
});
