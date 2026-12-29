import { createQuireKitLicenseNotice, setQuireKitLicense, type QuireKitProduct } from "@quirekit/license";
import { useEffect, useMemo, useState, type HTMLAttributes } from "react";
import { QuireButton, QuireEditable, QuireSelect } from "@quirekit/ui-react";
import { documentTitle, noticeBackground, observeNoticeVisibility, projectZoomMenu, stepZoomPreset } from "@quirekit/editor-ui/workspace";
import type { EditorUIDocumentTitleProps, EditorUINoticeOverlayProps, EditorUIZoomControlProps } from "./types";

/** @param props - Product-owned name and rename request. @returns Inline title with its final extension excluded. */
export function EditorUIDocumentTitle({ filename, extension, label, readOnly = false, onRename, maxLength = 120, ...rest }: EditorUIDocumentTitleProps) {
  const title = documentTitle(filename, extension);
  const [draft, setDraft] = useState<string>();
  useEffect(() => setDraft(undefined), [title, readOnly]);
  return <QuireEditable {...rest} value={draft ?? title} label={label} variant="block" hideLabel controls={false}
    submitMode="both" autoResize maxLength={maxLength} readOnly={readOnly} onValueChange={setDraft}
    onValueRevert={() => setDraft(undefined)} onValueCommit={name => {
      setDraft(undefined);
      if (!readOnly) onRename?.(name);
    }} />;
}

/** @param props - Product's reactive visibility policy. @returns A non-intercepting notice or no overlay. */
export function EditorUINoticeOverlay({ source, label, href, linkTitle, badgeClass, className }: EditorUINoticeOverlayProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => observeNoticeVisibility(source, setVisible), [source]);
  return visible ? <div className={["qk-notice-overlay", className].filter(Boolean).join(" ")} style={{ backgroundImage: noticeBackground(label) }}>
    <a className={["qk-notice-overlay__badge", badgeClass].filter(Boolean).join(" ")} href={href}
      target="_blank" rel="noopener noreferrer" title={linkTitle}>{label}</a>
  </div> : null;
}

/** @param props - Localized state. @returns Status announcement matching the editor status bar. */
export function EditorUISaveStatus({ label, className, ...attributes }: HTMLAttributes<HTMLSpanElement> & { label: string }) {
  return <span {...attributes} role="status" className={className} aria-label={label} title={label} />;
}

/** @param props - Current mode and effective percentage. @returns A menu and two step buttons. */
export function EditorUIZoomControl(props: EditorUIZoomControlProps) {
  const { label, inLabel, outLabel, step, percent, modes, value, onZoom } = props;
  /** @param direction - Button direction. */
  function change(direction: 1 | -1): void {
    const next = step ? percent + step * direction : stepZoomPreset(percent, direction);
    if (next !== undefined) onZoom?.(next);
  }
  return <div role="group" aria-label={label} className={props.className ?? "qk-editor-inline-toggle"}>
    {/* Guard mouse focus transfer only. WebKit needs an uncancelled touch pointerdown to emit click. */}
    <QuireButton variant="ghost" size="sm" aria-label={outLabel} disabled={percent <= 25}
      onMouseDown={e => e.preventDefault()} onClick={() => change(-1)}>−</QuireButton>
    <QuireSelect value={value} items={projectZoomMenu(props)} label={label} size="sm" variant="text" placement="top-end"
      width={!props.compact && modes.some(m => m.value === value) ? "160px" : "80px"} contentWidth="184px"
      {...props.open === undefined ? {} : { open: props.open }} onOpenChange={open => props.onOpenChange?.(open)}
      onValueChange={next => props.onSelect?.(next)} />
    <QuireButton variant="ghost" size="sm" aria-label={inLabel} disabled={percent >= 400}
      onMouseDown={e => e.preventDefault()} onClick={() => change(1)}>+</QuireButton>
  </div>;
}

/**
 * @param product - Product line represented by this workspace.
 * @param licenseKey - Explicit application key. Omission keeps the global configuration.
 * @returns A stable visibility source shared with the Vue notice layer.
 */
export function useEditorLicense(product: QuireKitProduct, licenseKey?: string | null) {
  useEffect(() => {
    if (licenseKey !== undefined) setQuireKitLicense(licenseKey);
  }, [licenseKey]);
  return useMemo(() => createQuireKitLicenseNotice(product), [product]);
}
