import { formatQuireKitShortcut } from "@quirekit/ui";
import type { ClassicEditorRenderContext } from "@classic/types";
import type { ClassicEditorClipboardOperation } from "./types";

const messages: Record<ClassicEditorClipboardOperation, readonly [zh: string, en: string]> = {
  copy: ["浏览器未允许从菜单写入剪贴板，请按 Ctrl/⌘+C 复制。", "The browser blocked menu access to the clipboard. Press Ctrl/⌘+C to copy."],
  cut: ["浏览器未允许从菜单写入剪贴板，内容未剪切。请按 Ctrl/⌘+X 剪切。", "The browser blocked menu access to the clipboard; nothing was cut. Press Ctrl/⌘+X to cut."],
  paste: ["浏览器未允许从菜单读取剪贴板，请按 Ctrl/⌘+V 粘贴（Ctrl/⌘+Shift+V 只粘贴文本）。", "The browser blocked menu access to the clipboard. Press Ctrl/⌘+V to paste (Ctrl/⌘+Shift+V for text only)."],
  "paste-text": ["浏览器未允许从菜单读取剪贴板，请按 Ctrl/⌘+Shift+V 只粘贴文本。", "The browser blocked menu access to the clipboard. Press Ctrl/⌘+Shift+V to paste text only."]
};

/**
 * Shows a shared toast explaining a refused menu clipboard operation.
 *
 * @param context - Mounted product context owning the task surface.
 * @param operation - Operation the browser refused.
 */
export function reportClassicEditorClipboardBlocked(
  context: ClassicEditorRenderContext,
  operation: ClassicEditorClipboardOperation
): void {
  const zh = context.locale === "zh-CN";
  const message = classicClipboardFailure(zh, operation);
  const reading = operation === "paste" || operation === "paste-text";
  const handle = context.instance.tasks.startTask({
    taskId: "classic-clipboard-menu",
    kind: reading ? "import" : "export",
    phase: "processing",
    label: zh ? (reading ? "无法读取剪贴板" : "无法写入剪贴板") : (reading ? "Clipboard unavailable" : "Clipboard write blocked")
  });
  context.instance.tasks.update(handle, {
    phase: "error",
    diagnostics: [{ code: "clipboard-permission-denied", message, retryable: false }]
  });
}

/** @param zh - Chinese copy. @param operation - Rejected operation.
 * @returns Localized fallback shortcut for this platform. */
export function classicClipboardFailure(zh: boolean, operation: ClassicEditorClipboardOperation) {
  return formatQuireKitShortcut(messages[operation][zh ? 0 : 1]);
}
