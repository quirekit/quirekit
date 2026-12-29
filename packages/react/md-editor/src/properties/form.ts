import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { mdPropertyDraft, saveMdProperty, type MdPropertyDraft } from "@quirekit/md-editor/controls";
import type { DocumentPropertiesProps, DocumentProperty } from "@quirekit/msfe-markdown-extras";

/** @param view - Current source projection. @param entry - Existing property, omitted for the add form. @param accepted - Optional host update on acceptance. @returns Local draft and keyboard handlers. */
export function usePropertyForm(view: DocumentPropertiesProps, entry?: DocumentProperty, accepted?: () => void) {
  const root = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState<MdPropertyDraft>();
  const [error, report] = useState("");
  const editing = !!draft;
  const restore = useRef(false);
  useLayoutEffect(() => {
    if (view.readOnly) {
      setDraft(undefined);
      report("");
      restore.current = false;
    } else if (editing) {
      root.current?.querySelector<HTMLElement>(entry ? "input, textarea, [role=switch]" : "[data-property-add] input")?.focus();
    } else if (restore.current) {
      root.current?.querySelector<HTMLElement>(entry ? "[data-property-edit]" : "[data-property-add-trigger]")?.focus();
      restore.current = false;
    }
  }, [editing, !!entry, view.readOnly]);

  /** Retain the revision actually displayed when the user started editing. */
  function begin(): void {
    setDraft(mdPropertyDraft(view, entry));
    report("");
  }
  /** Restore the initiating control after the form has been removed. */
  function close(): void {
    restore.current = true;
    setDraft(undefined);
    report("");
  }
  /** Commit through the source guard retained in the draft. */
  function save(): void {
    if (!draft || view.readOnly) return;
    const reason = saveMdProperty(draft);
    if (reason) report(reason);
    else { accepted?.(); close(); }
  }
  /** @param event - Enter on a field or Escape on the form. Native IME and multiline entries retain their own shortcuts. */
  function keyDown(event: KeyboardEvent<HTMLElement>): void {
    if (!draft || event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
    }
    const target = (event.target as HTMLElement).tagName;
    if (event.key === "Enter" && (target === "INPUT" && typeof entry?.value !== "boolean" ||
      target === "TEXTAREA" && (event.metaKey || event.ctrlKey))) {
      event.preventDefault();
      save();
    }
  }
  return { root, draft: view.readOnly ? undefined : draft, error, report, begin, close, save, keyDown,
    text: (text: string) => setDraft(value => value && { ...value, text }),
    key: (key: string) => setDraft(value => value && { ...value, key }) };
}
