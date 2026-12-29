import type { Node as PMNode } from "@quirekit/pm";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { openRichContent } from "../rich-content/tasks";
import type { RichContentSurface } from "../rich-content/types";
import { restoreBlockEditorFocus } from "../ui/focus";
import { editableObjectPosition } from "../ui/objects/actions";
import { requestedWebLinkView, webLinkViewMenu } from "./menu";
import { readWebMetadata } from "./metadata";
import type { BlockWebCardHost } from "./types";

/**
 * @param surface - Retained object surface and editor.
 * @param node - Current canonical resource.
 * @param editable - Current host policy.
 * @param copying - Clipboard write lock for this resource.
 * @param feedback - Copy result for this resource.
 * @param host - Framework-owned transient UI.
 * @returns Tools and guarded actions for a valid link, or null for unusable metadata.
 */
export function blockWebCardActions(surface: RichContentSurface, node: PMNode, editable: boolean,
  copying: boolean, feedback: string, host: BlockWebCardHost) {
  const metadata = readWebMetadata(node.attrs);
  if (!metadata) return null;
  const mode = node.attrs.mode === "embed" ? "preview" : "card";
  const position = surface.position(), editor = surface.editor;
  const tools: readonly QuireKitToolbarEntry[] = [
    ...(editable ? [webLinkViewMenu(mode, view => position !== undefined && editor.can().setBlockWebCardView(position, node, view)),
      { value: "edit", label: mode === "preview" ? "编辑网页嵌入" : "编辑网页卡片", icon: "edit" }] : []),
    { value: "copy", disabled: copying, label: feedback || "复制链接", icon: feedback === "链接已复制" ? "check" : "copy" },
    { value: "open", label: "打开原网页", icon: "externalLink" },
    ...(mode === "preview" ? [{ value: "reload", label: "重新加载预览", icon: "refreshCw" }] : []),
    ...(editable ? [{ value: "delete", label: "删除网页", icon: "trash" }] : [])
  ];
  const url = metadata.url;
  /** Open only the validated location in its owning window. */
  function open(): void { surface.dom.ownerDocument.defaultView?.open(url, "_blank", "noopener,noreferrer"); }
  /** @param value - Web action or display choice from the public toolbar. */
  function execute(value: string): void {
    if (value === "open") return open();
    if (value === "copy") {
      void host.copy({
        ownerDocument: surface.dom.ownerDocument, readValue: () => url, timeout: 2000,
        onSuccess: () => host.feedback("链接已复制"), onError: () => host.feedback("复制失败，请重试")
      });
      return;
    }
    if (value === "reload") return host.reload();
    const current = editableObjectPosition(surface, node, editable);
    if (current === undefined) return;
    const view = requestedWebLinkView(value);
    if (view && editor.commands.setBlockWebCardView(current, node, view)) {
      if (view === "link" || view === "title") { restoreBlockEditorFocus(editor); host.openLink(false); }
    } else if (value === "edit") openRichContent(editor, mode === "preview" ? "embed" : "webCard", undefined, current);
    else if (value === "delete") editor.chain().closeHistory().deleteRange({ from: current, to: current + node.nodeSize }).run();
  }
  return { metadata, mode, tools, label: mode === "preview" ? "网页嵌入快捷工具" : "网页卡片快捷工具", open, execute };
}
