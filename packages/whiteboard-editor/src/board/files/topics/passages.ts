import { createMindMapDocument, type MindMapDocument, type MindMapOutline } from "@quirekit/mind-map";
import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Item, Scene } from "../../model/types";
import type { Page } from "../../pages/types";

/**
 * @param item - 白板上的对象。只读用户放回白板后保留的文字。
 * @returns 没有关联标记的文字和已删除的段落不导出。
 */
function passage(item: Item): string | undefined {
  if (item.isDeleted || item.type !== "text" || !whiteboardRecord(item.customData)) return;
  const ref = item.customData.quirekitSource;
  if (!whiteboardRecord(ref) || ref.version !== 1 || !Array.isArray(ref.items) || !ref.items.length) return;
  if (!ref.items.every((v) => whiteboardRecord(v) && typeof v.id === "string" && v.id &&
      Number.isSafeInteger(v.version) && Number.isSafeInteger(v.nonce))) return;
  const text = item.originalText ?? item.text;
  return typeof text === "string" && text.trim() ? text : undefined;
}

/**
 * @param pages - 点击导出时的页面顺序和不可变场景。
 * @param english - 标题及未命名页使用的语言。
 * @returns 可编辑的两级大纲。没有关联文字时不生成空文件。
 */
export function passageMap(pages: readonly Page[], english: boolean): MindMapDocument | undefined {
  const chapters: MindMapOutline[] = [];
  for (const [index, page] of pages.entries()) {
    const scene: Scene = page.scene;
    const entries = scene.elements.flatMap(item => {
      const text = passage(item);
      return text ? [{ x: item.x, y: item.y, text }] : [];
    });
    if (!entries.length) continue;
    // 同位置保持图层顺序。仅传递可见原文，避免把来源标识或整页内容交给导图编码器。
    entries.sort((a, b) => a.y - b.y || a.x - b.x);
    chapters.push({
      text: page.title || (english ? "Page " + (index + 1) : "第 " + (index + 1) + " 页"),
      children: entries.map(({ text }) => ({ text, children: [] }))
    });
  }
  if (!chapters.length) return;
  return createMindMapDocument({ text: english ? "Whiteboard notes" : "白板笔记", children: chapters },
    { layout: "logical-right" });
}
