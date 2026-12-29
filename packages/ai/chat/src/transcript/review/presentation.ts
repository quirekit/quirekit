import type { AiChatLocale, AiChatReview } from "../../types";
import { createReviewDiff } from "./diff";

/** @param locale - Interface language. @returns Editable follow-up for a previous failed operation. */
export function chatReviewDraft(locale: AiChatLocale): string {
  return locale === "zh-CN" ? "上次的修改没有写入，请按当前内容重新修改。" : "The last edit was not applied. Please redo it on the current content.";
}

/**
 * @param review - The document's candidate and most recent observed decision.
 * @param locale - Workspace language.
 * @param diagnostics - Explicit developer opt-in for raw views and structural information.
 * @param locatable - The application exposes a reveal action.
 * @returns Labels and sections. Raw documents are never serialized in normal review mode.
 */
export function chatReviewView(review: AiChatReview, locale: AiChatLocale, diagnostics = false, locatable = false) {
  const zh = locale === "zh-CN";
  const { preview } = review;
  const changes = preview.changes ?? [];
  const count = changes.length;
  const decided = review.state !== "pending";
  const initial = 3;
  const rest = changes.slice(initial);
  const title = count === 0 ? zh ? "审阅修改" : "Review changes"
    : zh ? count + " 处修改" : count + (count === 1 ? " change" : " changes");
  const more = zh ? "其余 " + rest.length + " 处修改" : rest.length + (rest.length === 1 ? " more change" : " more changes");
  const textDiff = !count && !decided ? createReviewDiff(preview.sourceText, preview.candidateText) : "";
  const viewDiff = diagnostics && preview.sourceView !== undefined && preview.candidateView !== undefined
    ? createReviewDiff(preview.sourceView, preview.candidateView) : "";
  const structureDiff = diagnostics
    ? createReviewDiff(JSON.stringify(preview.sourceDocument, null, 2), JSON.stringify(preview.candidateDocument, null, 2))
    : "";
  return {
    changes, first: changes.slice(0, initial), rest, decided, title, more, textDiff, viewDiff, structureDiff,
    firstLocatable: locatable ? changes.find(change => change.source) : undefined,
    label: zh ? "AI 修改预览" : "AI edit preview", retry: zh ? "重新修改" : "Try again",
    show: zh ? "查看修订" : "Show changes", details: zh ? "查看修改" : "View details",
    text: zh ? "文本差异" : "Text changes",
    unchanged: zh ? "文本未变化，只调整了格式或结构。" : "Text is unchanged; only formatting or structure changed.",
    diagnostics: zh ? "开发者：原始差异" : "Developer: raw differences",
    view: zh ? "AI 视图差异" : "AI view changes", structure: zh ? "结构差异" : "Structure changes"
  };
}
