import { useLocaleContext } from "@ark-ui/react/locale";
import { hasChatTransferFiles, type QuireKitChatComposerContext } from "@quirekit/ui/shared";
import { useEffect, useId, useImperativeHandle, useRef, useState, type KeyboardEvent } from "react";
import { withRef } from "../../shared/react";
import { QuireButton, QuireIconButton } from "../../button/button";
import { QuireTextarea } from "../../fields";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireChatComposerProps, QuireChatComposerInputProps, QuireChatComposerSubmitProps } from "./types";

/** @param e - Native keyboard information. @returns An unmodified key outside an IME. */
function plain(e: KeyboardEvent) {
  return !e.defaultPrevented && !e.nativeEvent.isComposing && e.keyCode !== 229 && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
}

/** @param props - Text and submission mode. @returns Textarea that preserves intentional line breaks. */
export const QuireChatComposerInput = /* @__PURE__ */ withRef(function QuireChatComposerInput({ value, defaultValue = "", onValueChange, label, placeholder, submitMode = "enter",
  size = "md", variant = "outline", rows = 1, maxRows = 8, onKeyDown, onSubmit, ...rest }: QuireChatComposerInputProps) {
  const text = useQuireKitMessages("chat").composer;
  const [draft, change] = useControllable(value, defaultValue, onValueChange);
  return <QuireTextarea {...rest} size={size} variant={variant} rows={rows} maxRows={maxRows} autoResize width="100%"
    enterKeyHint={submitMode === "enter" ? "send" : "enter"}
    aria-label={label ?? text.label} placeholder={placeholder ?? text.placeholder} value={draft} onValueChange={change}
    onKeyDown={e => {
      onKeyDown?.(e);
      if (submitMode !== "enter" || e.key !== "Enter" || !plain(e)) return;
      e.preventDefault();
      if (!e.repeat && !rest.disabled && !rest.readOnly) onSubmit?.({ text: draft });
    }} />;
});

/** @param props - Current send and stop eligibility. @returns A text or icon action. */
export function QuireChatComposerSubmit({ busy, canSubmit, disabled, appearance = "icon", color = "primary", size = "md",
  onSubmit, onStop }: QuireChatComposerSubmitProps) {
  const text = useQuireKitMessages("chat").composer;
  const label = busy ? text.stop : text.submit;
  const control = { color, size, disabled: !!disabled || (!busy && !canSubmit), "data-mode": busy ? "stop" : "submit",
    onClick: () => { if (busy) onStop?.(); else onSubmit?.(); } };
  return appearance === "text" ? <QuireButton {...control} variant="solid">{label}</QuireButton>
    : <QuireIconButton {...control} label={label} title={label} shape="circle" variant="solid">
      <QuireIcon name={busy ? "stop" : "arrowUp"} size={16} />
    </QuireIconButton>;
}

/** @param props - Message and composable regions. @returns Composer with a shared submission policy. */
export const QuireChatComposer = /* @__PURE__ */ withRef(function QuireChatComposer({ ref, value, defaultValue = "", onValueChange, onSubmit, onStop, label, placeholder, size = "md",
  layout = "panel", density = "comfortable", inlineActionsOnNarrow, variant = "outline", disabled = false, busy = false, readOnly = false,
  hasContent = false, submitDisabled = false, addTransferFiles, rows, maxRows = 8, submitMode = "enter", submitAppearance = "icon",
  submitColor = "primary", renderHeader, renderLeading, renderInput, renderTools, renderActions, renderSubmit, renderFooter,
  onPaste, onDragOver, onDragLeave, onDrop, className, ...rest }: QuireChatComposerProps) {
  const locale = useLocaleContext();
  const text = useQuireKitMessages("chat").composer;
  const [draft, change] = useControllable(value, defaultValue, onValueChange);
  const [dragging, drag] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const footerId = useId();
  const files = !disabled && !readOnly && addTransferFiles;
  useEffect(() => { if (!files) drag(false); }, [files]);
  /** @param options - Focus native or custom input without scrolling the outer conversation. */
  function focus(options?: FocusOptions) { field.current?.querySelector<HTMLElement>("textarea, input, [contenteditable]")?.focus(options); }
  useImperativeHandle(ref, () => ({ focus }), []);
  const canSubmit = !disabled && !busy && !readOnly && !submitDisabled && (!!draft.trim() || hasContent);
  const context: QuireKitChatComposerContext = {
    value: draft, label: label ?? text.label, disabled, readOnly, busy, canSubmit, submitMode: busy || submitDisabled ? "button" : submitMode,
    updateValue: next => { if (!disabled && !readOnly) change(next); },
    submit: () => { if (canSubmit) onSubmit?.({ text: draft }); },
    stop: () => { if (!disabled && busy) onStop?.(); }
  };
  return <div dir={locale.dir} {...rest} className={cx("qk-chat-composer", className)} role="group" aria-label={context.label}
    data-inline-actions-on-narrow={inlineActionsOnNarrow || undefined}
    data-layout={layout} data-variant={variant} data-density={density} data-disabled={disabled || undefined}
    data-readonly={readOnly || undefined} data-file-dragging={dragging || undefined} onPaste={e => {
      onPaste?.(e);
      if (!e.defaultPrevented && files && hasChatTransferFiles(e.clipboardData) && files(e.clipboardData)) e.preventDefault();
    }} onDragOver={e => {
      onDragOver?.(e);
      if (e.defaultPrevented || !files || !hasChatTransferFiles(e.dataTransfer)) return;
      e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = "copy"; drag(true);
    }} onDragLeave={e => {
      onDragLeave?.(e);
      if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) drag(false);
    }} onDrop={e => {
      onDrop?.(e); drag(false);
      if (e.defaultPrevented || !files || !hasChatTransferFiles(e.dataTransfer)) return;
      e.preventDefault(); e.stopPropagation(); files(e.dataTransfer);
    }}>
    <div className="qk-chat-composer__surface" onPointerDown={e => {
      if (disabled || e.button || (e.target as Element).closest("button,a,input,textarea,select,label,[contenteditable],[role=button],[role=combobox],[role=menuitem],[tabindex]")) return;
      e.preventDefault(); focus({ preventScroll: true });
    }}>
      {renderHeader && <div className="qk-chat-composer__header">{renderHeader(context)}</div>}
      <div className="qk-chat-composer__editor">
        {renderLeading && <div className="qk-chat-composer__leading">{renderLeading(context)}</div>}
        <div ref={field} className="qk-chat-composer__input" onKeyDown={e => {
          if (e.key !== "Escape" || !plain(e) || e.repeat || !busy || disabled) return;
          e.preventDefault(); e.stopPropagation(); context.stop();
        }}>
          {renderInput ? renderInput(context) : <QuireChatComposerInput value={draft} label={context.label} size={size}
            placeholder={placeholder ?? text.placeholder} variant="embedded" aria-describedby={renderFooter ? footerId : undefined}
            submitMode={context.submitMode} disabled={disabled} readOnly={readOnly} rows={rows ?? (layout === "inline" ? 1 : 2)}
            maxRows={maxRows} onValueChange={context.updateValue} onSubmit={context.submit} />}
        </div>
      </div>
      <div className="qk-chat-composer__bar">
        {renderTools && <div className="qk-chat-composer__tools">{renderTools(context)}</div>}
        <div className="qk-chat-composer__trailing">
          {renderActions && <div className="qk-chat-composer__actions">{renderActions(context)}</div>}
          <div className="qk-chat-composer__submit">
            {renderSubmit ? renderSubmit(context) : <QuireChatComposerSubmit busy={busy} disabled={disabled} canSubmit={canSubmit}
              appearance={submitAppearance} color={submitColor} size={layout === "inline" || density === "compact" ? "sm" : "md"}
              onSubmit={context.submit} onStop={context.stop} />}
          </div>
        </div>
      </div>
    </div>
    {renderFooter && <div id={footerId} className="qk-chat-composer__footer">{renderFooter(context)}</div>}
  </div>;
});
