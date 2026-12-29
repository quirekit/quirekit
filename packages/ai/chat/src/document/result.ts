import { createReviewDiff } from "../transcript/review/diff";
import type { AiChatController, AiChatLocale, AiChatSnapshot } from "../types";
import type { AiChatComparison, AiChatDesignChoice, AiChatOutcome, ChatResultState } from "./types";

/**
 * @param locale - Workspace language.
 * @returns Wording for the explicit local document actions.
 */
export function chatResultLabels(locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  return {
    apply: zh ? "采用并起草" : "Apply and draft", more: zh ? "换一组方向" : "Request other directions",
    applied: zh ? "已采用，发送草稿后继续" : "Applied. Send the draft to continue",
    show: zh ? "查看修改" : "Show changes", compare: zh ? "对比修改" : "Compare changes",
    next: zh ? "下一处" : "Next", previous: zh ? "上一处" : "Previous", close: zh ? "关闭" : "Close",
    draft: zh ? "基于刚才的修改，继续调整" : "Continue revising the previous changes",
    revise: zh ? "继续修改" : "Revise", download: zh ? "下载当前副本" : "Download current copy",
    restore: zh ? "恢复到修改前" : "Restore before edit",
    confirm: zh ? "恢复到本次修改前？" : "Restore the document before this edit?",
    warning: zh ? "这次及之后的助手修改会一起撤回。原对话会保留。其他人或你手动修改后，恢复将停止。"
      : "This also reverts later assistant edits. Your original chat stays available. Other edits prevent restoration.",
    cancel: zh ? "取消" : "Cancel", document: zh ? "仅恢复文档" : "Document only",
    both: zh ? "恢复文档并从此前对话继续" : "Restore and resume earlier chat",
    stale: zh ? "文档已变化或当前不可用，请核对最新内容。" : "The document changed or is unavailable. Check the current version.",
    noPreview: zh ? "无法生成预览，请在文档中查看。" : "Preview unavailable. Check the document.",
    noDownload: zh ? "导出失败，请重试。" : "Export failed. Try again.",
    noRestore: zh ? "无法恢复，请检查文档版本和对话记录。当前修改已保留。" : "Check the document version and conversation history. Your edits were kept."
  };
}

/**
 * @param comparison - One host-rendered comparison.
 * @param locale - Workspace language.
 * @returns A text patch or two ordered image sides with accessible empty states.
 */
export function chatComparisonView(comparison: AiChatComparison, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  return {
    patch: comparison.kind === "text" ? createReviewDiff(comparison.before, comparison.after) : "",
    sides: [
      { label: zh ? "修改前" : "Before", src: comparison.before, missing: zh ? "新增幻灯片" : "Slide added" },
      { label: zh ? "修改后" : "After", src: comparison.after, missing: zh ? "已删除幻灯片" : "Slide removed" }
    ]
  };
}

/**
 * @param controller - Live document session.
 * @param result - One editor-owned checkpoint. Re-create this presenter if its revision is replaced.
 * @param locale - Workspace language.
 * @returns A local, observable presenter for the requested result, shared by the native views.
 */
export function createChatResult(controller: AiChatController, result: AiChatOutcome, locale: AiChatLocale) {
  const text = chatResultLabels(locale);
  const listeners = new Set<() => void>();
  let state: ChatResultState = { working:false, index:0, confirming:false, chosen:"", notice:"" };
  let designs: readonly AiChatDesignChoice[] = [];
  let generation = 0;
  try { designs = result.designs?.() ?? []; } catch { /* A detached host has no design choices. */ }

  /** @param patch - Updated fields for this card. */
  function set(patch: Partial<ChatResultState>): void {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }
  /** @param snapshot - Host snapshot. @param local - Observable card snapshot. @returns Available actions for this particular turn. */
  function actions(snapshot: AiChatSnapshot, local: ChatResultState = state) {
    const blocked = local.working || snapshot.pending || !!snapshot.queued.length;
    const joint = result.canResume && !snapshot.draftAttachments?.length;
    return { blocked, joint };
  }
  /** @param active - Whether the confirmation should be open. */
  function confirm(active: boolean): void {
    if (active && (!result.restore || state.chosen || actions(controller.getSnapshot()).blocked)) return;
    set({ confirming:active });
  }
  /** @param choice - Selected direction. @returns Editable follow-up only if the editor applied this exact design. */
  function choose(choice: AiChatDesignChoice): string | undefined {
    if (actions(controller.getSnapshot()).blocked || state.chosen) return;
    try {
      if (choice.choose()) {
        set({ chosen: choice.label, notice:"" });
        return choice.prompt;
      }
    } catch { /* A stale design is not a successful change. */ }
    set({ notice: text.stale });
    return undefined;
  }
  /** @returns Whether the editor located the modification. */
  function show(): boolean {
    try { if (result.show?.()) return true; } catch { /* The original target may have disappeared. */ }
    set({ notice: text.stale });
    return false;
  }
  /** Drop the generated preview, including any pending request for another location. */
  function close(): void {
    if (!state.comparison) return;
    generation++;
    set({ comparison:undefined, working:false });
  }
  /** @param index - Requested comparison, starting at zero. */
  async function compare(index = 0): Promise<void> {
    if (actions(controller.getSnapshot()).blocked || !result.compare || state.chosen || index < 0 || index >= count) return;
    const request = ++generation;
    set({ working:true, notice:"" });
    try {
      const comparison = await result.compare(index);
      if (generation === request) set({ comparison, index, notice: comparison ? "" : text.stale });
    } catch { if (generation === request) set({ notice:text.noPreview }); }
    finally { if (generation === request) set({ working:false }); }
  }
  /** Run the named native export on explicit request. */
  async function download(): Promise<void> {
    if (!result.download || actions(controller.getSnapshot()).blocked) return;
    set({ working:true, notice:"" });
    try { await result.download(); } catch { set({ notice:text.noDownload }); }
    finally { set({ working:false }); }
  }
  /** @param resume - Whether to resume the conversation at the preceding answer as well. */
  async function restore(resume: boolean): Promise<void> {
    const { blocked, joint } = actions(controller.getSnapshot());
    if (blocked || !state.confirming || (resume && !joint)) return;
    set({ confirming:false, working:true });
    // Only the session may validate the live revision and perform a native restore or fork.
    try {
      if (!await controller.restoreCheckpoint?.(result.messageId, resume)) set({ notice:text.noRestore });
    } catch { set({ notice:text.noRestore }); }
    finally { set({ working:false }); }
  }
  /** @param listener - Store invalidation listener. @returns Release for the current component lifetime. */
  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  const count = result.comparisonCount ?? 1;
  return { text, count, designs, getSnapshot: () => state, subscribe, actions, choose, show, confirm, compare, close, download, restore };
}
