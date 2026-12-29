import { useEffect, useRef, useState } from "react";
import { editorToolDialogBreakpoint } from "@quirekit/editor-ui/workspace";
import { QuireButton, QuireDialogRoot, QuireDialogContent, QuireField, QuireInput, QuireLocaleProvider, QuireDrawerRoot, QuireDrawerContent, useQuireNarrowLayout } from "@quirekit/ui-react";
import type { EditorConfirmDialogProps, EditorPasswordDialogProps, EditorTaskDialogProps } from "./types";

/** @param props - Editor-owned task lifecycle. @returns A themed form or a dialog with controlled dismissal. */
export function EditorTaskDialog({ show, title, className, showClose = true, size = "medium", description, busy = false, maskClosable, closeOnEsc, nonModal,
  themeRoot, popupAttributes, onEscapeKeyDown, onClose, persistent, onSubmit, error, children, width, height, footer, restoreFocus = true }: EditorTaskDialogProps) {
  const canClose = !busy && !persistent;
  return <QuireDialogRoot open={show} modal={!nonModal} trapFocus={!nonModal} preventScroll={!nonModal}
    restoreFocus={restoreFocus} {...onEscapeKeyDown && {onEscapeKeyDown}} closeOnEscape={canClose && closeOnEsc !== false}
    closeOnInteractOutside={canClose && !!maskClosable} onOpenChange={open => { if (!open && canClose) onClose(); }}>
    <QuireDialogContent {...popupAttributes} {...className && {className}} title={title} showBackdrop={!nonModal} {...description && {description}} showClose={showClose && canClose} busy={busy} errorText={error ?? ""}
      {...themeRoot && { portalTarget:themeRoot }} size={size === "wide" ? "large" : size}
      width={width ?? (size === "wide" ? "min(96vw, 1080px)" : undefined)} height={height} footer={footer}
      as={onSubmit ? "form" : "div"} onSubmit={event => { event.preventDefault(); if (!busy) onSubmit?.(); }}>
      {children}
    </QuireDialogContent>
  </QuireDialogRoot>;
}

/**
 * @param props - Fields and draft state owned above the responsive boundary.
 * @returns A localized tool dialog or a bottom sheet on small screens.
 */
export function EditorToolDialog({locale, ...props}: Omit<EditorTaskDialogProps, "onSubmit" | "onEscapeKeyDown"> & { locale: string }) {
  const {show, title, busy, persistent, closeOnEsc, maskClosable, themeRoot, onClose} = props;
  const target = themeRoot ?? (typeof document === "undefined" ? null : document.documentElement);
  const narrow = useQuireNarrowLayout(show ? target : null, editorToolDialogBreakpoint);
  const canClose = !busy && !persistent;
  return <QuireLocaleProvider locale={locale.startsWith("zh") ? "zh-CN" : "en"}>
    {narrow ? <QuireDrawerRoot side="bottom" open={show} closeOnEscape={canClose && closeOnEsc !== false}
      restoreFocus={props.restoreFocus ?? true} closeOnInteractOutside={canClose && !!maskClosable} dragEnabled={false}
      onOpenChange={open => {if (!open && canClose) onClose();}}>
      <QuireDrawerContent {...props.popupAttributes && { contentAttributes: props.popupAttributes }} title={title} description={props.description} size="large" showClose={canClose}
        {...themeRoot && {portalTarget:themeRoot}} footer={props.footer}>
        {props.className ? <div className={props.className}>{props.children}</div> : props.children}
        {props.error && <div role="alert">{props.error}</div>}
      </QuireDrawerContent>
    </QuireDrawerRoot> : <EditorTaskDialog {...props}/>}
  </QuireLocaleProvider>;
}

/** @param props - Product workspace. @returns Wide editor task. */
export function EditorWorkspaceDialog(props: EditorTaskDialogProps) {
  return <EditorTaskDialog size="wide" {...props} />;
}

/** @param props - Condition and decision handlers. @returns Confirm/cancel dialog. */
export function EditorConfirmDialog({ message, cancelLabel, confirmLabel, destructive, onConfirm, ...props }: EditorConfirmDialogProps) {
  return <EditorTaskDialog {...props} size="small" footer={<>
    <QuireButton type="button" disabled={!!props.busy} onClick={props.onClose}>{cancelLabel}</QuireButton>
    <QuireButton type="button" disabled={!!props.busy} color={destructive ? "danger" : "primary"} variant="solid" onClick={onConfirm}>
      {confirmLabel}
    </QuireButton>
  </>}><p>{message}</p></EditorTaskDialog>;
}

/** @param props - Opening attempt. @returns A new field for every file, cleared on dismissal. */
export function EditorUIOpenPasswordDialog(props: EditorPasswordDialogProps) {
  return props.name === undefined ? null : <Password key={props.name} {...props} />;
}

/** @param props - Current password request. @returns A focused, single-file form. */
function Password({ name, label, cancelLabel, openLabel, allowEmpty, onSubmit, ...props }: EditorPasswordDialogProps) {
  const [value, setValue] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const disabled = !!props.busy || (!allowEmpty && !value);
  useEffect(() => {
    if (!props.busy && props.error) { field.current?.focus(); field.current?.select(); }
  }, [props.busy, props.error]);
  return <EditorTaskDialog {...props} size="small" show onSubmit={() => { if (!disabled) onSubmit(value); }}
    footer={<>
      {!props.persistent && <QuireButton type="button" onClick={props.onClose}>{cancelLabel}</QuireButton>}
      <QuireButton type="submit" color="primary" variant="solid" disabled={disabled}>{openLabel}</QuireButton>
    </>}>
    <p>{name}</p>
    <QuireField label={label} width="100%">{({ controlProps }) =>
      <QuireInput {...controlProps} ref={field} type="password" autoComplete="off" value={value} onValueChange={setValue}
        disabled={!!props.busy} width="100%" />}</QuireField>
  </EditorTaskDialog>;
}
