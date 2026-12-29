import type { Editor } from "@quirekit/core";
import type { QuireKitMenuEntry } from "@quirekit/ui";
import { translateBlockText } from "../../localization/text";
import { readBlockEditorLocale } from "../../localization/runtime";
import { readBlockListFeature } from "../../lists/feature";
import { readBlockTableFeature } from "../../table/feature";
import { exportBlockBackup, importBlockText, importBlockBackup } from "./document";

/**
 * @param locale - Product language.
 * @param editable - Whether replacement is allowed.
 * @param busy - Whether another read is still pending.
 * @returns The same two-level directory for desktop and touch.
 */
export function blockFileMenu(locale: string, editable: boolean, busy: boolean): readonly QuireKitMenuEntry[] {
  /** @param text - Interface copy. @returns Localized label. */
  const t = (text: string) => translateBlockText(locale, text);
  return [
  { value: "imports", label: t("导入"), kind: "submenu", icon: "fileInput", children: [
    { value: "import-json", label: t("JSON 完整备份") + "…", fileKind: "code", suffix: ".json",
      description: t("替换正文和标题，可撤销正文"), disabled: !editable || busy },
    { value: "import-txt", label: t("纯文本") + "…", fileKind: "text", suffix: ".txt",
      description: t("替换正文，可撤销"), disabled: !editable || busy }
  ] },
  { value: "exports", label: t("导出"), kind: "submenu", icon: "fileOutput", children: [
    { value: "json", label: t("JSON 完整备份"), fileKind: "code", suffix: ".json" },
    { value: "html", label: t("静态网页"), fileKind: "web", suffix: ".html" },
    { value: "txt", label: t("纯文本"), fileKind: "text", suffix: ".txt", description: t("不含格式和图形") }
  ] }
];
}

/**
 * @param editor - Current session.
 * @param title - Authored title.
 * @param value - Explicit format.
 * @returns Feedback after requesting a browser download.
 */
export function downloadBlockFile(editor: Editor, title: string, value: "json" | "html" | "txt"): string {
  const filename = (title || translateBlockText(readBlockEditorLocale(editor), "未命名文档")).replace(/[\\/:*?"<>|]/g, "_");
  const html = value === "html" ? readBlockListFeature(editor)?.exportHTML(editor) ?? editor.getHTML() : "";
  const content = value === "json" ? exportBlockBackup(editor, title) : value === "html"
    ? `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{max-width:900px;margin:40px auto;padding:20px;font:16px/1.7 system-ui}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:8px}pre{white-space:pre-wrap}</style><h1>${escapeHtml(title)}</h1>${readBlockTableFeature(editor)?.exportHTML?.(editor, html) ?? html}`
    : editor.getText();
  const mime = value === "json" ? "application/json" : value === "html" ? "text/html" : "text/plain";
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a"); link.href = url; link.download = `${filename}.${value}`; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return value === "json" ? "已导出完整 JSON 备份" : value === "html" ? "已导出静态 HTML，交互对象请保留 JSON 备份" : "已导出纯文本，格式和图形不包含在内";
}
/** @param value - Plain host title. @returns Safe HTML text. */
function escapeHtml(value: string): string { return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!); }

/**
 * @param file - Selected document.
 * @param accept - Requested suffix.
 * @returns A message key on format or size mismatch.
 */
export function blockFileError(file: File, accept: string): string | undefined {
  if (!file.name.toLowerCase().endsWith(accept)) return accept === ".json" ? "请选择 JSON 备份" : "请选择 TXT 文本";
  if (file.size > 8 * 1024 * 1024) return "请选择小于 8 MB 的文档";
}

/**
 * @param editor - Canonical session that received the file.
 * @param pending - Selection-time document and title.
 * @param currentTitle - Reads the host title at commit time.
 * @returns Replacement title only for a named backup.
 */
export async function replaceBlockFile(editor: Editor, pending: { file: File; doc: Editor["state"]["doc"]; title: string }, currentTitle: () => string | undefined): Promise<string | undefined> {
  const {file, doc, title} = pending;
  const text = await file.text();
  if (editor.isDestroyed || !editor.isEditable || editor.state.doc !== doc || currentTitle() !== title) throw new Error("读取期间文档已变化，请重新导入");
  if (/\.json$/i.test(file.name)) return importBlockBackup(editor, text);
  if (!importBlockText(editor, text)) throw new Error("无法导入文本");
}
