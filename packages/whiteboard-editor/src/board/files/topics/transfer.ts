import { createWhiteboardDocument, parseWhiteboard, serializeWhiteboard, whiteboardMaximumBytes } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { downloadWhiteboardFile } from "../../../ui/download";
import { scopedScene } from "../../model/subset";
import { validated } from "../../model/scene";
import { pageName } from "../../pages/tiles";
import type { Board } from "../../session";
import { promptFor } from "../../ui/navigation/prompt";
import { placeDiagram } from "../diagram/place";
import { topicsToItems } from "./layout";

/** @param board - Current workspace. @param input - Local file or explicit Markdown.
 * @returns A localizable failure, or undefined once the import is committed.
 */
async function insert(board: Board, input: File | string): Promise<string | undefined> {
  const page = board.book.current,
    pane = board.panel,
    t = board.t.bind(board);
  const changed = () =>
    board.readOnly ||
    board.composing ||
    board.dragging ||
    !!board.editing ||
    board.lifetime.signal.aborted ||
    board.book.current !== page ||
    pane !== board.panel;
  const stale = t("画布已改变，请重新插入", "The board changed. Insert again.");
  if (changed()) return stale;
  const name = typeof input === "string" ? "outline.md" : input.name.toLowerCase();
  if (typeof input !== "string" && input.size > whiteboardMaximumBytes) return t("文件超过 16 MB", "File exceeds 16 MB.");
  try {
    let maps;
    if (typeof input !== "string" && /\.(qmind|xmind|json)$/.test(name)) {
      const converter = board.services.conversion;
      if (!converter) return t("不支持此文件格式", "Unsupported file format.");
      maps = await converter.read(input);
    } else {
      const source = typeof input === "string" ? input : await input.text();
      const fence = "`".repeat(3);
      if (source.includes(fence + "quirekit-whiteboard")) {
        const lines = source.trim().split(/\r?\n/);
        if (lines.length !== 3 || lines[0] !== fence + "quirekit-whiteboard" || lines[2] !== fence)
          return t("请单独插入一个白板代码块", "Insert a single whiteboard block.");
        const doc = parseWhiteboard(lines[1]!);
        if (doc.scene.quirekitPages) return t("请导入单页白板", "Import one page at a time.");
        if (changed()) return stale;
        const next = validated(doc.scene);
        if (board.scene.quirekitWorkshop || board.scene.elements.some((item) => !item.isDeleted))
          board.transition(() => board.book.insert(next, doc.title));
        else board.commit(next, []);
        if (board.scene !== next) return t("无法插入白板，请检查容量", "Check the board capacity.");
        board.fit();
        return;
      }
      const { importMindMapText } = await import("@quirekit/mind-map/text");
      maps = [importMindMapText(source, name.endsWith(".txt") ? "outline" : "markdown").document];
    }
    if (changed()) return stale;
    const items = topicsToItems(maps);
    if (!items.length) throw new Error("empty");
    if (!placeDiagram(board, items)) return t("主题过多，无法插入", "Too many topics to insert.");
    if (maps.some((map) => map.version > 2))
      board.warn(
        t(
          "已导入主题和层级，原文件保留样式及附件",
          "Topics and hierarchy imported. Keep the original for styles and attachments."
        )
      );
  } catch {
    return t("无法导入，请检查文件格式、缩进和大小", "Check the file format, indentation and size.");
  }
}

/** @param board - Open drawing surface. @param file - Selected document, or open a prompt for pasted Markdown. @returns Import completion. */
export async function importTopics(board: Board, file?: File): Promise<void> {
  if (!file) {
    promptFor(
      board,
      board.t("Markdown 大纲", "Markdown outline"),
      board.t("# 设计评审\n- 移动端\n  - 触控反馈\n- 桌面端", "# Design review\n- Mobile\n  - Touch feedback\n- Desktop"),
      true,
      (value) => insert(board, value)
    );
    return;
  }
  const error = await insert(board, file);
  if (error && !board.lifetime.signal.aborted) board.warn(error);
}

/** @param board - Current page and selection. @param kind - Editable document block or a semantic text projection.
 * @returns Completion of the exact snapshot requested before loading optional converters.
 */
export async function exportTopics(board: Board, kind: "qmind" | "md" | "json" | "xmind" | "block" = "qmind"): Promise<void> {
  const title = pageName(board, board.book.state.active);
  const selection = board.selected.size ? board.selection : undefined;
  const items = selection ?? board.scene.elements;
  try {
    let blob: Blob;
    if (kind === "block") {
      const scene = scopedScene(board.scene, selection);
      const source = serializeWhiteboard({ ...createWhiteboardDocument(uuid(), title), scene });
      const fence = "`".repeat(3);
      blob = new Blob([fence + "quirekit-whiteboard\n", source, "\n" + fence + "\n"], { type: "text/markdown" });
    } else {
      const { itemsToTopics } = await import("./outline");
      const doc = itemsToTopics(items, title);
      if (!doc) {
        if (!board.lifetime.signal.aborted) board.warn(board.t("没有可转换的文字", "No text to convert."));
        return;
      }
      if (kind === "md") {
        const { exportMindMapText } = await import("@quirekit/mind-map/text");
        blob = new Blob([exportMindMapText(doc, "markdown").text], { type: "text/markdown" });
      } else {
        if (!board.services.conversion) return;
        blob = await board.services.conversion.write(doc, kind);
      }
    }
    if (board.lifetime.signal.aborted) return;
    downloadWhiteboardFile(
      board.owner,
      blob,
      title.replace(/[\\/:*?"<>|]/g, "_") + (kind === "block" ? ".board.md" : "." + kind)
    );
  } catch {
    if (!board.lifetime.signal.aborted) board.warn(board.t("无法导出，请缩小选区", "Export failed. Select fewer objects."));
  }
}

/**
 * @param board - 本次操作所在的白板。整本导出独立于选区导出。
 * @param format - 大纲或导图。
 * @returns 下载完成或错误已显示。
 */
export async function exportPassages(board: Board, format: "qmind" | "md" | "xmind" = "qmind"): Promise<void> {
  const { pages } = board.book.state;
  const { english, services } = board;
  const { signal } = board.lifetime;
  try {
    const { passageMap } = await import("./passages");
    if (signal.aborted) return;
    const doc = passageMap(pages, english);
    if (!doc) return board.warn(board.t("先为笔迹添加关联文字，或把笔记段落放回白板",
      "Add linked text to a stroke or place a note paragraph on the board first."));
    let file: Blob;
    if (format === "md") {
      const { exportMindMapText } = await import("@quirekit/mind-map/text");
      file = new Blob([exportMindMapText(doc, "markdown").text], { type: "text/markdown" });
    } else {
      if (!services.conversion) return;
      file = await services.conversion.write(doc, format);
    }
    if (!signal.aborted) downloadWhiteboardFile(board.owner, file, doc.root.text + "." + format);
  } catch {
    if (!signal.aborted) board.warn(board.t("关联文字导出失败，请检查内容和大小", "Could not export linked text. Check its size and content."));
  }
}
