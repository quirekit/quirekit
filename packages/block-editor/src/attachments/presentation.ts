import type { Node as PMNode } from "@quirekit/pm";
import type { QuireKitToolbarEntry, QuireKitAttachmentActionDetails } from "@quirekit/ui";
import type { BlockResource, RichContentSurface } from "../rich-content/types";
import { openRichContent } from "../rich-content/tasks";
import { downloadBlockResource, editableObjectPosition } from "../ui/objects/actions";

const modes = [{ value: "inline", label: "行内视图", icon: "type" }, { value: "card", label: "卡片视图", icon: "panelTop" }] as const;

/**
 * @param surface - Retained attachment owner.
 * @param node - Committed attachment node.
 * @param editable - Current host policy.
 * @returns File metadata, presentation choices and authoritative object actions.
 */
export function blockAttachmentPresentation(surface: RichContentSurface, node: PMNode, editable: boolean) {
  const resources = node.attrs.items as BlockResource[];
  const mode = node.isInline ? "inline" : "card";
  const fileItems = resources.map(item => ({
    id: item.id, name: item.name, mediaType: item.mime, url: item.src,
    ...(item.size === undefined ? {} : { size: item.size }), actions: node.isInline ? [] : ["download"] as const
  }));
  const pos = surface.position(), editor = surface.editor;
  const tools: readonly QuireKitToolbarEntry[] = [
    ...(editable ? modes.map(item => {
      const disabled = pos === undefined || !editor.can().setBlockAttachmentView(pos, node, item.value);
      return { ...item, value: "view:" + item.value, kind: "toggle" as const, pressed: mode === item.value, disabled,
        ...(disabled ? { disabledReason: "当前位置不支持此视图" } : {}) };
    }) : []),
    ...(editable ? [{ value: "views", label: "", kind: "separator" as const }, { value: "edit", label: "编辑附件", icon: "edit" }] : []),
    { value: "download", label: "下载文件", icon: "download" },
    ...(editable ? [{ value: "delete", label: "删除附件", icon: "trash" }] : [])
  ];
  /** @param id - Original file identifier within this card. */
  function download(id: string | undefined): void {
    const resource = resources.find(item => item.id === id);
    if (resource) downloadBlockResource(surface, resource);
  }
  /** @param event - Public attachment download intent. */
  function action(event: QuireKitAttachmentActionDetails): void {
    if (event.action === "download") download(event.attachmentId);
  }
  /** @param event - Reading mode lets a card open the file without duplicating nested control actions. */
  function click(event: MouseEvent): void {
    if (editable || !(event.target instanceof Element) || event.target.closest("button,input,a,[data-rich-interactive]")) return;
    download(event.target.closest<HTMLElement>("[data-attachment-id]")?.dataset.attachmentId);
  }
  /** @param value - Selected view or file operation. */
  function execute(value: string): void {
    if (value === "download") return resources.forEach(item => downloadBlockResource(surface, item));
    const current = editableObjectPosition(surface, node, editable);
    if (current === undefined) return;
    const view = modes.find(item => "view:" + item.value === value);
    if (view) editor.commands.setBlockAttachmentView(current, node, view.value);
    else if (value === "edit") openRichContent(editor, "attachment", undefined, current);
    else if (value === "delete") editor.chain().closeHistory().deleteRange({ from: current, to: current + node.nodeSize }).run();
  }
  return { mode, fileItems, tools, action, click, execute };
}
