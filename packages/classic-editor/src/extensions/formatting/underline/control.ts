import type { QuireEditor } from "@quirekit/core";
import { isUnderlineStyle } from "@quirekit/extension-underline";
import type { ClassicEditorLocale } from "../../../types";
import { resolveBuiltinClassicEditorMessage } from "../../../localization";
import { collectClassicSelectedTextSegments } from "../../typography/effective-format/selection";
import { textPanelMessage } from "../text-panel/copy";
import { classicMarkValue } from "../text-panel/value";

/** @param locale - Product locale. @param owner - Workspace document. @returns Stable split action and its anchored gallery. */
export function classicUnderlineControl(locale: ClassicEditorLocale, owner: Document) {
  return {
    value: "underline", kind: "split", icon: "underline", contentRenderer: "underline",
    label: textPanelMessage(locale, "underline"),
    disclosureLabel: resolveBuiltinClassicEditorMessage(locale, "underlineStyles"),
    overlayProps: { portalTarget: owner.body, contentAttributes: { lang: locale, class: "qk-editor-underline-popup" } }
  } as const;
}

/** @param editor - Active editor, sampled only while the gallery is open. @returns A uniform style or undefined for mixed text. */
export function selectedClassicUnderline(editor: QuireEditor) {
  const value = classicMarkValue(collectClassicSelectedTextSegments(editor), "underline", "underlineType", "none");
  return isUnderlineStyle(value) ? value : undefined;
}
