import type { Node as PMNode } from "@quirekit/pm";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { translateBlockText } from "../../localization/text";
import { openRichContent } from "../../rich-content/tasks";
import type { BlockResource, RichContentKind, RichContentSurface } from "../../rich-content/types";

/** @param surface - Retained document owner. @param resource - Original file requested by the user. */
export function downloadBlockResource(surface: RichContentSurface, resource: BlockResource): void {
  const link = surface.dom.ownerDocument.createElement("a");
  link.href = resource.src; link.download = resource.name;
  link.target = "_blank"; link.rel = "noopener noreferrer"; link.click();
}

/**
 * Resolve positions only when the user acts. A floating toolbar can survive document movement.
 * @param surface - Target node view.
 * @param node - Original snapshot.
 * @param editable - Host permission.
 * @returns The current editable position, or undefined for a stale or read-only node.
 */
export function editableObjectPosition(surface: RichContentSurface, node: PMNode, editable: boolean): number | undefined {
  const editor = surface.editor, pos = surface.position();
  return editable && !editor.isDestroyed && editor.isEditable && pos !== undefined && editor.state.doc.nodeAt(pos) === node ? pos : undefined;
}

/**
 * @param surface - Retained resource owner.
 * @param node - Original snapshot.
 * @param editable - Current host policy.
 * @param locale - Interface language.
 * @returns Object tools and commands shared by gallery, player and column views.
 */
export function blockResourceActions(surface: RichContentSurface, node: PMNode, editable: boolean, locale: string) {
  const columns = !!surface.contentDOM, gallery = node.type.name === "imageGallery";
  const kind: RichContentKind = columns ? "columns" : gallery ? "imageGallery" : node.attrs.kind;
  const name = translateBlockText(locale, gallery ? "多图" : kind === "audio" ? "音频" : kind === "video" ? "视频" : "附件");
  const label = columns ? "分栏快捷工具" : translateBlockText(locale, "{kind}快捷工具", { kind: name });
  const source: BlockResource | undefined = !gallery && (kind === "audio" || kind === "video") ? node.attrs.items?.[0] : undefined;
  const tools: readonly QuireKitToolbarEntry[] = columns ? (editable ? [
    { value: "layout", label: "分栏布局", icon: "columns" },
    { value: "unwrap", label: "解除分栏", icon: "rows2" }
  ] : []) : [
    ...(editable ? [{ value: "edit", label: translateBlockText(locale, "编辑{kind}", { kind: name }), icon: "edit" }] : []),
    ...(source ? [{ value: "download", label: "下载文件", icon: "download" }] : []),
    ...(editable ? [{ value: "delete", label: translateBlockText(locale, "删除{kind}", { kind: name }), icon: "trash2" }] : [])
  ];
  /** @param action - An explicit toolbar intent. */
  function execute(action: string): void {
    if (source && action === "download") return downloadBlockResource(surface, source);
    const pos = editableObjectPosition(surface, node, editable);
    if (pos === undefined) return;
    if (action === "layout" || action === "edit") openRichContent(surface.editor, kind, undefined, pos);
    if (action === "unwrap" && columns) surface.editor.commands.unwrapBlockColumns(pos);
    if (action === "delete" && !columns) surface.editor.chain().closeHistory().deleteRange({ from: pos, to: pos + node.nodeSize }).run();
  }
  return { label, tools, execute };
}
