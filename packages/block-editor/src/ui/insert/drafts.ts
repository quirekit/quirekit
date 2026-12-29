import { v4 } from "uuid";
import { createColumns } from "../../columns/model";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import type { BlockResource, RichContentRequest } from "../../rich-content/types";
import type { BlockWebLinkMetadata } from "../../web-card/types";
import { webLinkTitle } from "../../web-card/metadata";
import { webURL } from "../../rich-content/urls";
import { validResources } from "../../resources/model";
import { storeBlockFiles } from "../../resources/files";

/** The same labels, artwork and order at every link presentation. */
export const webLinkViews = [
  { value: "link", label: "链接视图", icon: "link" },
  { value: "title", label: "标题视图", icon: "type" },
  { value: "card", label: "卡片视图", icon: "panelTop" },
  { value: "preview", label: "预览视图", icon: "monitor" }
] as const;

export const blockColumnPresets = [{value:"equal",label:"两栏",widths:[50,50]},{value:"left",label:"左窄右宽",widths:[33,67]},{value:"right",label:"左宽右窄",widths:[67,33]},{value:"three",label:"三栏",widths:[34,33,33]},{value:"four",label:"四栏",widths:[25,25,25,25]}];

/** @param request - Existing or new card. @param mode - Presentation. @param web - Normalized metadata. @returns Canonical inline or block content. */
export function blockWebContent(request: RichContentRequest, mode: string, web: BlockWebLinkMetadata): QuireJSONContent[] {
  return mode === "link" || mode === "title"
    ? [{type:"paragraph",content:[{type:"text",text:mode === "link" ? web.url : webLinkTitle(web),marks:[{type:"link",attrs:{href:web.url,web}}]}]}]
    : [{type:"webCard",attrs:{...request.node?.attrs,...web,mode:mode === "preview" ? "embed" : "card"}}];
}

/** Shared choices for the file and URL branches of an attachment draft. */
export const blockResourceChoices = {
  sources:[{value:"file",label:"本地文件"},{value:"url",label:"网络链接"}],
  columns:[{value:"2",label:"两张"},{value:"3",label:"三张"},{value:"4",label:"四张"}],
  styles:[{value:"inline",label:"行内"},{value:"card",label:"卡片"}]
};

export const blockResourceLabels:Record<string,string>={imageGallery:"多图",attachment:"附件",audio:"音频",video:"视频"};

/** @param kind - Resource task. @returns Input filter matching the final family check. */
export function blockResourceAccept(kind: string): string | undefined {
  return kind === "imageGallery" ? "image/png,image/jpeg,image/webp,image/gif,image/avif":kind==="audio"?"audio/*":kind==="video"?"video/*":undefined;
}

/**
 * @param kind - Resource task.
 * @param items - Existing files.
 * @param url - User-supplied URL.
 * @param name - Optional filename.
 * @param fallback - Localized kind label.
 * @returns Validated draft retaining the current order.
 */
export function appendBlockResource(kind: string, items: readonly BlockResource[], url: string, name: string, fallback: string): BlockResource[] {
  const single = kind === "audio" || kind === "video";
  const src = webURL(url);
  if (!src) throw new Error("请输入完整的 http 或 https 文件地址");
  if (items.length >= 24 && !single) throw new Error("每组最多 24 个文件");
  let filename = name.trim();
  if (!filename) {
    try { filename = decodeURIComponent(new URL(src).pathname.split("/").pop() || ""); }
    catch { /* A malformed URL segment uses the localized name. */ }
  }
  const mime = kind === "imageGallery" ? "image/jpeg" : kind === "audio" ? "audio/mpeg" : kind === "video" ? "video/mp4" : "application/octet-stream";
  const item = { id: v4(), src, name: filename || fallback, mime };
  return single ? [item] : [...items,item];
}

/**
 * @param editor - Session owning storage and permissions.
 * @param request - Captured insertion or update target.
 * @param draft - Local or remote files and display settings.
 * @param signal - Revoked when the task closes.
 * @param progress - Local file preparation progress.
 * @returns One source-bound insertion, or null after cancellation.
 */
export async function blockResourceContent(editor: Editor, request: RichContentRequest,
  draft: {items: readonly BlockResource[]; files: File[]; caption: string; columns: string; inline: boolean},
  signal: AbortSignal, progress: (percent: number) => void): Promise<QuireJSONContent[] | null> {
  const {kind} = request;
  const gallery = kind === "imageGallery", single = kind === "audio" || kind === "video";
  if (!editor.isEditable || editor.state.doc !== request.doc) throw new Error("文档或权限已变化，请重新打开");
  const prepared = draft.files.length ? await storeBlockFiles(editor,draft.files,signal,progress) : [];
  if (signal.aborted) return null;
  const items = single && prepared.length ? prepared : [...draft.items,...prepared];
  const family = gallery ? "image/" : kind === "audio" ? "audio/" : kind === "video" ? "video/" : undefined;
  if (!validResources(items,family)) throw new Error("请检查文件名称、类型和数量");
  if (!editor.isEditable || editor.state.doc !== request.doc) throw new Error("文档或权限已变化，请重新打开");
  const type = gallery ? "imageGallery" : kind === "attachment" && draft.inline ? "inlineAttachment" : "blockAsset";
  return [{type, attrs:{...request.node?.attrs,items,kind,caption:draft.caption.trim(),columns:Number(draft.columns)}}];
}

/** @param request - Captured column group, if any. @returns The matching preset or the initial even split. */
export function initialBlockColumns(request: RichContentRequest): string {
  const widths: unknown = request.node?.attrs.widths;
  return blockColumnPresets.find(item => Array.isArray(widths) && widths.length === item.widths.length &&
    item.widths.every((value,index) => value === widths[index]))?.value ?? "equal";
}

/**
 * @param editor - Document owner.
 * @param request - Captured insertion or existing group.
 * @param value - Choice from the common column catalog.
 * @param save - New group insertion through the host's guarded command.
 * @param close - Dismiss a successful update of an existing group.
 * @returns The error to show when a mapping or permission has expired.
 */
export function commitBlockColumns(editor: Editor, request: RichContentRequest, value: string,
  save: (content: readonly QuireJSONContent[]) => void, close: () => void): string {
  const item = blockColumnPresets.find(preset => preset.value === value);
  const stale = "文档或权限已变化，请关闭后重新打开";
  if (!item || editor.isDestroyed || !editor.isEditable || editor.state.doc !== request.doc) return stale;
  if (!request.node) save([createColumns(item.widths)]);
  else {
    if (!editor.commands.setBlockColumns(request.range.from,item.widths)) return stale;
    editor.commands.closeHistory();
    close();
  }
  return "";
}
