import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui/shared";

/**
 * @param items - Product-authored choices. Values and workbook content are kept as supplied.
 * @param t - Translator for the workbench rendering the choices.
 * @returns Choices with localized labels.
 */
export function editorChoiceLabels<Entry extends { readonly label: string }>(items: readonly Entry[], t: (message: string) => string): readonly Entry[] {
  return items.map(item => ({ ...item, label: t(item.label) }));
}

/** @param item - Product-authored menu item. @param t - Workbench translator. @returns Localized menu item. */
export function editorMenuLabel(item: QuireKitMenuEntry, t: (message: string) => string): QuireKitMenuEntry {
  return {
    ...item, label: t(item.label),
    ...(item.reason ? { reason: t(item.reason) } : {}),
    ...(item.children ? { children: item.children.map(child => editorMenuLabel(child, t)) } : {})
  };
}

/** @param item - Product-authored toolbar item. @param t - Workbench translator. @returns Localized toolbar item. */
export function editorToolbarLabel(item: QuireKitToolbarEntry, t: (message: string) => string): QuireKitToolbarEntry {
  return {
    ...item, label: t(item.label),
    ...(item.text ? { text: t(item.text) } : {}),
    ...(item.tooltip ? { tooltip: t(item.tooltip) } : {}),
    ...(item.disabledReason ? { disabledReason: t(item.disabledReason) } : {}),
    ...(item.actionLabel ? { actionLabel: t(item.actionLabel) } : {}),
    ...(item.actionTooltip ? { actionTooltip: t(item.actionTooltip) } : {}),
    ...(item.disclosureLabel ? { disclosureLabel: t(item.disclosureLabel) } : {}),
    ...(item.disclosureTooltip ? { disclosureTooltip: t(item.disclosureTooltip) } : {}),
    ...(item.children ? { children: item.children.map(child => editorToolbarLabel(child, t)) } : {}),
    ...(item.items ? { items: item.items.map(child => editorMenuLabel(child, t)) } : {})
  };
}
