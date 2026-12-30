import { whiteboardRecord } from "@quirekit/whiteboard";
import type { LinkedPassage, SourceItem, TaskSource } from "@quirekit/whiteboard-core";
import { area, boxOf } from "../model/geometry";
import { createItem, layoutText } from "../model/objects";
import type { Item } from "../model/types";
import type { Board } from "../session";
import { promptFor } from "../ui/navigation/prompt";
import { resolveSource, revealSource, taskSource } from "./source";

/**
 * @param board - 当前工作区。签字格和精简画板不新增文字入口。
 * @returns 是否能在原稿旁插入独立文字。
 */
export function canAddPassage(board: Board): boolean {
  return !board.readOnly && !board.fixedViewport && board.registry.addTools.has("text");
}

/**
 * @param board - 拥有当前页与撤销记录的工作区。
 * @param target - 打开笔记或输入框时捕获的原迹。
 * @param value - 用户主动放回的一段纯文本。
 * @returns 失败时保留输入并提示原因。
 */
export function addPassage(board: Board, target: TaskSource, value: string): string | undefined {
  return addPassages(board, [{ source: target, text: value }]);
}

/**
 * @param board - 当前白板。
 * @param passages - 选区按阅读顺序截出的段落，每段分别关联自己的原迹。
 * @returns 全部放回，或整批停止并说明原因。
 */
export function addPassages(board: Board, passages: readonly LinkedPassage[]): string | undefined {
  if (!passages.length || !canAddPassage(board) || board.dragging || board.editing || board.lifetime.signal.aborted)
    return board.t("当前无法添加文字", "Cannot add text right now");
  const before = board.scene;
  if (before.elements.length + passages.length > 10_000) return board.t("白板容量不足", "The board is full");
  const live = new Map(before.elements.filter((item) => !item.isDeleted).map((item) => [item.id, item]));
  const sources = new Set<Item>();
  for (const { text, source } of passages) {
    if (!text.trim() || text.trim().length > 2000)
      return board.t("每段请输入 1 至 2000 个字符", "Enter 1 to 2,000 characters per passage");
    const found = resolveSource(board, source, live);
    if (typeof found === "string") return board.t("原迹已修改或删除", "The source changed or was removed");
    for (const item of found) sources.add(item);
  }

  // 只用并集决定整列位置。原稿避让按世界坐标扫描一次，文字之间保留同样的行距。
  const box = area([...sources]);
  const x = box.x + box.width + 32;
  const width = 320;
  const obstacles = [...live.values()].map(boxOf)
    .filter((b) => b.x + b.width > x - 16 && b.x < x + width + 16)
    .sort((a, b) => a.y - b.y);
  let y = box.y;
  let next = 0;
  const labels: Item[] = [];
  for (const { text, source } of passages) {
    const items = source.items.map(({ id, version, nonce }) => ({ id, version, nonce }));
    const label = layoutText({
      ...createItem("text", { x, y }),
      width,
      autoResize: false,
      originalText: text.trim(),
      customData: { quirekitSource: { version: 1, items } }
    });
    while (next < obstacles.length && obstacles[next]!.y < y + label.height + 16) {
      const b = obstacles[next++]!;
      y = Math.max(y, b.y + b.height + 16);
    }
    if (![x, y].every((n) => Number.isFinite(n) && Math.abs(n) <= 10_000_000))
      return board.t("原迹离画布边界太近", "The source is too close to the board edge");
    label.y = y;
    labels.push(label);
    y += label.height + 16;
  }
  board.commit({ ...before, elements: [...before.elements, ...labels] }, labels.map((label) => label.id));
  if (board.scene === before) return board.t("白板容量不足", "The board is full");
  board.choose("selection");
  board.fit([...labels, ...sources]);
}

/**
 * @param board - 选区所属的工作区。提交时重新核对原迹。
 */
export function promptPassage(board: Board): void {
  if (!canAddPassage(board) || !board.selected.size) return;
  const target = taskSource(board, "selection");
  promptFor(board, board.t("添加关联文字", "Add linked text"), "", true, (text) => addPassage(board, target, text));
}

/**
 * @param board - 当前页和编辑选区。
 * @param label - 文件内的普通文字，来源只在本页解析。
 */
export function locatePassage(board: Board, label?: Item): void {
  const data = label?.customData;
  const link = whiteboardRecord(data) ? data.quirekitSource : undefined;
  const items: SourceItem[] = [];
  if (whiteboardRecord(link) && link.version === 1 && Array.isArray(link.items) && link.items.length < board.scene.elements.length) {
    for (const entry of link.items) {
      if (!whiteboardRecord(entry) || typeof entry.id !== "string" || entry.id === label?.id ||
          typeof entry.version !== "number" || typeof entry.nonce !== "number") {
        items.length = 0;
        break;
      }
      items.push({ id: entry.id, version: entry.version, nonce: entry.nonce });
    }
  }
  const result = revealSource(board, {
    documentId: board.options.document.id, pageId: board.book.current.id, scope: "selection", items
  });
  if (result !== "shown") board.warn(board.t("原迹已修改或删除", "The source changed or was removed"));
}
