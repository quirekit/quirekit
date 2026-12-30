import type { QuireKitMenuEntry } from "@quirekit/ui/shared";
import type { ClassicEditorDocumentServiceMenuContribution, ClassicEditorText } from "../../types";
import { editorHostFileItems, embeddedFileMenu, type ResolvedEditorEmbedding } from "@quirekit/editor-ui/workspace";
import type { ClassicFileAction } from "./types";

/** Both native menus place the document password action after formats and before printing. */
export const classicOpenPasswordMenu = { label: "documentOpenPasswordMenu", icon: "lock", order: 200 } as const;

/** Both native menus end with what the document says about itself. */
export const classicPropertiesMenu = { label: "documentProperties", icon: "circleInfo", order: 400 } as const;

/** @param contribution - Installed file service. @returns Stable selection key shared by both menu hosts. */
export function classicFileKey(contribution: ClassicEditorDocumentServiceMenuContribution): string {
  return `document-service:${contribution.id}`;
}

/**
 * @param services - Available codecs in contribution order.
 * @param actions - Host commands including extension commands.
 * @param text - Resolve the language of the mounted product.
 * @param unavailable - Optional per-service input lock.
 * @returns Ordered product commands with one submenu per format family.
 */
export function classicFileMenu(
  services: readonly ClassicEditorDocumentServiceMenuContribution[], actions: readonly ClassicFileAction[],
  text: (value: ClassicEditorText) => string,
  unavailable?: (service: ClassicEditorDocumentServiceMenuContribution) => boolean
): QuireKitMenuEntry[] {
  const groups = new Map<string, QuireKitMenuEntry[]>();
  const rows: { order: number; entry: QuireKitMenuEntry }[] = [];
  // A provider can register the first row before another plugin contributes the group icon.
  const icons = new Map<string, string>();
  for (const item of services) {
    if (item.menuIcon !== undefined && !icons.has(item.menuId)) icons.set(item.menuId, item.menuIcon);
  }
  /** @param item - Action or file operation with its optional parent. */
  function add({order = 0, entry, menuId, menuLabel}: ClassicFileAction): void {
    if (menuId === undefined) { rows.push({ order, entry }); return; }
    let children = groups.get(menuId);
    if (!children) {
      children = [];
      groups.set(menuId, children);
      const icon = icons.get(menuId);
      rows.push({order, entry:{value:"menu:" + menuId, kind:"submenu", label:menuLabel ?? entry.label,
        children, ...(icon === undefined ? {} : {icon})}});
    }
    children.push(entry);
  }
  for (const item of services) {
    add({menuId:item.menuId, menuLabel:text(item.menuLabel), order:item.order, entry:{
      value:classicFileKey(item), label:text(item.label), fileKind:item.fileKind, suffix:item.suffix,
      description:item.description === undefined ? undefined : text(item.description),
      ...(unavailable?.(item) && {disabled:true})
    }});
  }
  for (const action of actions) add(action);
  return rows.sort((left, right) => left.order - right.order).map(row => row.entry);
}

/**
 * @param items - Complete file menu of either host.
 * @param embedding - Resolved embedding setting. Hidden ids may omit the internal prefix of their contribution.
 * @returns Commands the surrounding page leaves to the editor.
 */
export function classicEmbeddedFileMenu(items: readonly QuireKitMenuEntry[], embedding: ResolvedEditorEmbedding): readonly QuireKitMenuEntry[] {
  const prefixes = ["", "document-service:", "menu-item:", "menu:"];
  const hiddenFileItems = embedding.hiddenFileItems.flatMap(id => prefixes.map(prefix => prefix + id));
  return embeddedFileMenu(items, { ...embedding, hiddenFileItems }, editorHostFileItems.classic);
}
