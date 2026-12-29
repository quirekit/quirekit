import type { QuireEditor } from "@quirekit/core";
import { horizontalRulePresets } from "@quirekit/extension-horizontal-rule";
import type { ClassicEditorLocale } from "../../types";
import { resolveBuiltinClassicEditorMessage as message, type BuiltinClassicEditorMessageKey } from "../../localization";

const presetMessageKeys: Readonly<Record<string, BuiltinClassicEditorMessageKey>> = {
  thin: "horizontalRuleThin",
  standard: "horizontalRuleStandard",
  thick: "horizontalRuleThick",
  double: "horizontalRuleDouble",
  dotted: "horizontalRuleDotted",
  dashed: "horizontalRuleDashed",
  shaded: "horizontalRuleShaded"
};

/** @param locale - Editor language. @param editor - Selection owner. @returns Rule gallery trigger. */
export function classicRuleTrigger(locale: ClassicEditorLocale, editor: QuireEditor) {
  const label = message(locale, "horizontalRule");
  return { value: "rule", kind: "disclosure", indicator: true, label, text: label, icon: "horizontalRule",
    disabled: !editor.isEditable, contentPadding: "none", contentRenderer: "gallery", dismissal: "cancel" } as const;
}

/** @param locale - Editor language. @returns Accessible preset names in canonical order. */
export function classicRuleGallery(locale: ClassicEditorLocale) {
  const labels = Object.fromEntries(horizontalRulePresets.map(preset => {
    const key = presetMessageKeys[preset.id];
    return [preset.id, key ? message(locale, key) : preset.label];
  }));
  return { label: message(locale, "horizontalRulePresets"), labels };
}

/** @param editor - Live insertion target. @param key - Preset ID. @returns Whether the requested rule was inserted. */
export function insertClassicRule(editor: QuireEditor, key: string): boolean {
  const preset = horizontalRulePresets.find(rule => rule.id === key);
  return !!preset && editor.isEditable && editor.commands.setHorizontalRule(preset.style);
}
