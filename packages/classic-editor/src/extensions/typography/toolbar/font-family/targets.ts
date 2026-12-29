import type { Editor } from "@quirekit/core";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import type { ClassicEditorLocale } from "@classic/types";
import type { ClassicFontTarget } from "@classic/shell/components/font-library/types";
import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui";

/** @param locale - Product language. @returns Direct formatting targets in the shared script order. */
export function classicFontTargetChoices(locale: ClassicEditorLocale) {
  return ([
    ["all", "allScriptFontsShort"],
    ["eastAsia", "eastAsianFontShort"],
    ["latin", "latinFontShort"],
    ["complexScript", "complexScriptFontShort"]
  ] as const).map(([value, key]) => ({value, label:resolveBuiltinClassicEditorMessage(locale, key)}));
}

/**
 * Projects the font scope menu from only the active target and locale.
 * @param target - Current direct-formatting scope.
 * @param locale - Product language.
 * @returns Document settings action and independent script choices.
 */
export function createClassicFontTargetMenu(target: ClassicFontTarget, locale: ClassicEditorLocale): QuireKitMenuEntry[] {
  /** @param key - Built-in product label. @returns Label in the active locale. */
  const message = (key: Parameters<typeof resolveBuiltinClassicEditorMessage>[1]) => resolveBuiltinClassicEditorMessage(locale, key);
  return [
    { value: "document", label: message("documentFontShort") },
    { value: "document-separator", label: "", kind: "separator" },
    { value: "scripts", label: "", kind: "radio-group", selectedValue: target, children: classicFontTargetChoices(locale) }
  ];
}

/**
 * Labels the current picker and its accessible field.
 * @param target - Current script scope.
 * @param locale - Product language.
 * @returns Localized scope name.
 */
export function describeClassicFontTarget(target: ClassicFontTarget, locale: ClassicEditorLocale): string {
  const key = target === "eastAsia" ? "eastAsianFont" : target === "latin" ? "latinFont"
    : target === "complexScript" ? "complexScriptFont" : "allScriptFonts";
  return resolveBuiltinClassicEditorMessage(locale, key);
}

/**
 * Accepts only direct-formatting targets from the menu.
 * @param value - Public menu value, possibly the separate document action.
 * @returns Whether the value is a script scope.
 */
export function isClassicFontTarget(value: string | number): value is ClassicFontTarget {
  return value === "all" || value === "eastAsia" || value === "latin" || value === "complexScript";
}

/**
 * Routes the chosen logical family through the current script scope.
 * @param editor - Editor owning the selection.
 * @param target - Script slot selected in the typography menu.
 * @param family - Logical font name preserved on export.
 * @returns Whether the document accepted the change.
 */
export function applyClassicFontFamily(editor: Editor, target: ClassicFontTarget, family: string): boolean {
  if (editor.isDestroyed || !editor.isEditable || !family) return false;
  if (target === "latin") return editor.commands.setLatinFontFamily(family);
  if (target === "eastAsia") return editor.commands.setEastAsiaFontFamily(family);
  if (target === "complexScript") return editor.commands.setComplexScriptFontFamily(family);
  return editor.commands.setFontFamily(family);
}

/** Room for a common family name; a longer one is cut short and shown in full in the tooltip. */
export const classicFontFieldWidth = "114px";

/** Marks short enough for the fixed button; the full name is in its label. */
const marks = { eastAsia: "eastAsianFontMark", latin: "latinFontMark", complexScript: "complexScriptFontMark" } as const;

/**
 * Describes the font scope button, which keeps one width so that a new scope never moves its neighbours.
 * @param target - Current direct-formatting scope.
 * @param locale - Product language.
 * @returns An icon while the font applies to all text, otherwise the short name of the script.
 */
export function classicFontTargetControl(target: ClassicFontTarget, locale: ClassicEditorLocale) {
  const scope = classicFontTargetChoices(locale).find(choice => choice.value === target)!.label;
  const label = `${resolveBuiltinClassicEditorMessage(locale, "fontTargetMenu")}${locale === "zh-CN" ? "：" : ": "}${scope}`;
  // The next step is choosing a font, so the menu gives way once the scope is chosen.
  const items = createClassicFontTargetMenu(target, locale).map(entry => entry.children === undefined ? entry
    : { ...entry, children: entry.children.map(choice => ({ ...choice, closeOnSelect: true })) });
  return {
    value: "target", kind: "menu", trigger: "disclosure", label, tooltip: label, rowLabel: label, span: 1.6,
    ...(target === "all" ? { icon: "fontScript" } : { text: resolveBuiltinClassicEditorMessage(locale, marks[target]) }),
    attributes: { "data-font-target": target }, items, overlayProps: { width: "200px" }
  } satisfies QuireKitToolbarEntry;
}

/** @param label Localized library action. @returns The command shared by native dialog hosts. */
export function classicFontHubControl(label: string) {
  return { value: "hub", label, icon: "fontLibrary" } as const;
}
