import type { BlockSlotRef } from "@quirekit/extensions";
import type { Editor } from "@quirekit/core";
import type { QuireKitActionMenuEntry, QuireKitMenuEntry } from "@quirekit/ui";
import { localizeBlockEntries, translateBlockText } from "../../localization/text";
import { restoreBlockEditorFocus } from "../focus";
import { blockInsertItems } from "../insert/catalog";
import { insertAtBlockSlot, isDeferredBlockInsert } from "../insert/execute";
import { groupBlockInsertItems } from "../insert/layout";
import { blockStructureMenuItems } from "./menu";
import type { BlockActionTarget } from "./types";

/** @param items - Localized contributions. @param group - Enclosing group.
 * @returns Action tree retaining plugin payloads and selected options. */
function commands(items: readonly QuireKitMenuEntry[], group?: QuireKitMenuEntry): QuireKitActionMenuEntry[] {
  return items.flatMap<QuireKitActionMenuEntry>(item => {
    if (item.kind === "separator") return [];
    if (item.kind === "radio-group" || item.kind === "group") return commands(item.children ?? [],item);
    const icon = item.checked || item.value === group?.selectedValue ? "check" : item.icon;
    const row = {value:item.value,label:item.label,disabled:!!item.disabled,danger:item.tone === "danger",
      ...icon && {icon}, ...group?.label && {group:group.label}, ...item.reason && {description:item.reason}};
    return item.kind === "submenu" ? [{...row,kind:"branch",children:commands(item.children ?? [])}] : [{...row,kind:"command"}];
  });
}

/** @param editor - Owner of the installed insertion catalog.
 * @param target - Captured block range. @param context - Plugin menu items.
 * @param locale - Active editor language.
 * @returns One bottom directory with distinct insertion paths and the exact desktop commands. */
export function blockActionDirectory(editor: Editor, target: BlockActionTarget, context: readonly QuireKitMenuEntry[], locale: string) {
  const groups = groupBlockInsertItems(blockInsertItems(editor,"",true,locale));
  const actions = commands(localizeBlockEntries(locale,[...context,...blockStructureMenuItems(target,locale)]));
  return actions.map((action):QuireKitActionMenuEntry => {
    if (action.value !== "before" && action.value !== "after") return action;
    return {...action,kind:"branch",children:groups.flatMap(group => group.items.map(item => ({
      value:action.value+":"+item.id,kind:"command" as const,label:item.label,icon:item.icon,group:translateBlockText(locale,group.label)
    })))};
  });
}

/**
 * @param source - Immutable selected block range in document order.
 * @param side - Insert before the first block or after the last one.
 * @returns A revision-bound slot for menus, keyboard actions and table sizing.
 */
export function blockInsertionSlot(source: BlockActionTarget, side: "before" | "after"): BlockSlotRef {
  return { target:side === "before" ? source.block : source.blocks.at(-1)!, side,
    expectedDocumentRevision:source.range.expectedDocumentRevision };
}

/** @param editor - Owner of the frozen range. @param source - Block selection captured before opening the menu.
 * @param side - Relative insertion direction. @param id - Installed item identifier. @param close - Release the picker on acceptance.
 * @returns Whether the original target accepted the operation. */
export function insertBesideBlock(editor: Editor, source: BlockActionTarget, side: "before" | "after", id: string, close: () => void) {
  const slot = blockInsertionSlot(source,side);
  if (!insertAtBlockSlot(editor,slot,id)) return false;
  close();
  if (!isDeferredBlockInsert(id)) restoreBlockEditorFocus(editor);
  return true;
}
