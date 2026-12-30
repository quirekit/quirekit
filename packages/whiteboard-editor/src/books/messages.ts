import type { WhiteboardBookEntry } from "@quirekit/whiteboard";
import type { ReadingStatus, SearchDisplay, SearchResult } from "./search/types";
import type { FileAction, FilesView } from "./types";

/** @param locale - Current host language. @returns Shared text and accessible action names. */
export function bookMessages(locale: string) {
  const en = locale.startsWith("en");
  const t = (zh: string, english: string) => (en ? english : zh);
  return {
    title: t("本机文件", "Local files"),
    close: t("回到白板", "Back to board"),
    back: t("文件列表", "Files"),
    find: t("搜索文件名、页内文字和手迹", "Search files, text and handwriting"),
    results: t("内容匹配", "Matching passages"),
    loadMore: t("显示更多结果", "Show more matches"),
    documents: t("文件名匹配", "Matching file names"),
    correct: t("校正转写", "Correct transcript"),
    correction: t("校正后的文字", "Corrected text"),
    correctHint: t(
      "只修改本机搜索结果，保留原笔迹和笔记。",
      "This changes the local search result only. Your original ink and notes stay intact."
    ),
    stale: t("结果已变动，请刷新文件列表后重试。", "This result changed. Refresh the list and try again."),
    refresh: t("刷新文件列表", "Refresh files"),
    authorize: t("自动识别手迹", "Index handwriting"),
    pause: t("暂停识别", "Pause recognition"),
    resume: t("继续识别", "Resume recognition"),
    clear: t("清除手迹索引", "Clear handwriting index"),
    retry: t("重试识别", "Retry indexing"),
    consent: t(
      "将这本白板中尚未转写的手迹和以后新增、修改的手迹发送到已配置的 AI 服务。按页自动处理，可能产生费用。可随时暂停或清除。",
      "Send untranscribed handwriting and future ink changes in this book to the configured AI service. Processing runs by page and may incur charges. Pause or clear at any time."
    ),
    clearHint: t(
      "停止自动识别并删除这本白板的本机转写和搜索校正。原稿及已保存的笔记保留。",
      "Stop recognition and delete local transcripts and search corrections for this book. Keep original drawings and saved notes."
    ),
    location: (hit: SearchResult) =>
      [
        hit.entry.id.slice(0, 8),
        en ? "Page " + (hit.index + 1) : "第 " + (hit.index + 1) + " 页",
        hit.entry.pages[hit.index]?.title
      ]
        .filter(Boolean)
        .join(" · "),
    state: (s?: ReadingStatus) => {
      if (!s) return "";
      if (s.phase === "failed") return t("索引未完成，可重试", "Index incomplete. Retry available.");
      if (s.phase === "offline") return t("等待联网", "Waiting for connection");
      if (s.phase === "waiting") return t("等待索引", "Queued");
      if (s.phase === "building" || s.phase === "reading")
        return (
          (s.phase === "building" ? t("建立本机索引", "Indexing locally") : t("识别手迹", "Reading ink")) +
          " " +
          Math.min(s.done + 1, s.total) +
          "/" +
          s.total
        );
      return s.mode === "paused"
        ? t("识别已暂停", "Recognition paused")
        : s.mode === "auto"
        ? t("手迹已索引", "Handwriting indexed")
        : t("仅本机文字", "Local text only");
    },
    recent: t("最近使用", "Recent"),
    empty: t("还没有本机文件", "No local files yet"),
    none: t("没有匹配的文件", "No matching files"),
    local: t("文件保存在这台设备上。换设备前请导出整册。", "Files stay on this device. Export a book to take it with you."),
    new: t("新建白板", "New board"),
    snapshot: t("存入当前白板副本", "Copy current board"),
    import: t("导入文件", "Import file"),
    open: t("打开", "Open"),
    more: t("文件操作", "File actions"),
    name: t("文件名", "File name"),
    untitled: t("未命名白板", "Untitled board"),
    rename: t("重命名", "Rename"),
    copy: t("另存为", "Save as"),
    export: t("导出整册", "Export book"),
    remove: t("删除文件", "Delete file"),
    draft: t("恢复草稿", "Recover draft"),
    discard: t("丢弃草稿", "Discard draft"),
    previous: t("恢复上一版", "Restore previous"),
    cancel: t("取消", "Cancel"),
    pending: t("尚未保存", "Unsaved"),
    saved: t("已保存", "Saved"),
    drafted: t("草稿已保存", "Draft saved"),
    saving: t("正在保存", "Saving"),
    failed: t("保存失败", "Save failed"),
    save: t("保存", "Save"),
    next: t("下一页", "Next page"),
    prev: t("上一页", "Previous page"),
    jump: t("输入页码并回车", "Enter page number and press Enter"),
    add: t("添加一页", "Add page"),
    rescue: t("将当前页另存为新文件", "Save page as new file"),
    leave: t("放弃未保存的更改", "Leave without saving"),
    warning: t("部分文件的目录无法读取。其他文件仍可打开。", "Some files have damaged directories. Other files are available."),
    damaged: t("无法读取文件。请检查格式、页数和图片是否完整。", "Could not read the file. Check the format, pages and images."),
    conflict: t(
      "文件已在别处修改。请另存本页，或返回列表重新打开。",
      "File changed elsewhere. Save this page separately or reopen it from Files."
    ),
    storage: t(
      "无法保存。请检查本机可用空间和存储权限，再次尝试。",
      "Could not save. Check storage space and permissions, then retry."
    ),
    capacity: t("超过文件容量限制，原文件未被替换。", "This exceeds the file limit. The original is unchanged."),
    changed: t("本页仍在编辑，请完成输入并重新保存。", "Editing is still in progress. Finish input and save again."),
    recoverHint: t(
      "将用所选版本替换当前内容，当前版本会保留为上一版。",
      "This replaces the current content and keeps it as the previous version."
    ),
    removeHint: t(
      "将从本机删除这份文件、草稿及上一版。此操作无法撤销。",
      "The file, its draft and its previous version will be deleted from this device. This cannot be undone."
    ),
    discardHint: t("这份草稿将无法找回。已确认的版本仍然保留。", "This draft will be lost. The saved version will remain."),
    leaveHint: t("当前页尚未保存的修改会丢失。", "Unsaved changes to this page will be lost."),
    draftHint: t("有待恢复的草稿", "Draft available"),
    count: (n: number) => (en ? n + (n === 1 ? " page" : " pages") : n + " 页"),
    date: (ms: number) => new Date(ms).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })
  };
}

/** @param row - Current saved revision. @param search - Current authorization and waiting state. @returns Operations for this file only. */
export function bookActions(row: WhiteboardBookEntry, search?: SearchDisplay): FileAction[] {
  if (row.draft) return ["draft", "discard", "export"];
  const actions: FileAction[] = ["rename", "copy", "export"];
  const status = search?.status.get(row.id);
  if (status) {
    if (status.phase === "failed") actions.push("retry");
    if (status.mode === "auto") actions.push("pause");
    else if (search?.available) actions.push(status.mode === "paused" ? "resume" : "authorize");
    if (status.mode !== "local" || status.phase === "failed") actions.push("clear");
  }
  if (row.previous) actions.push("previous");
  actions.push("remove");
  return actions;
}

/** @param view - Current file list. @returns Recent items matching the supplied search. */
export function visibleBooks(view: FilesView): readonly WhiteboardBookEntry[] {
  const query = view.filter.trim().toLowerCase();
  return view.rows.filter((row) => row.title.toLowerCase().includes(query));
}

/** @param action - Selected operation. @param locale - Current language. @returns Consequence to confirm. */
export function bookWarning(action: FileAction, locale: string): string {
  const t = bookMessages(locale);
  if (action === "authorize" || action === "resume") return t.consent;
  if (action === "clear") return t.clearHint;
  return action === "remove"
    ? t.removeHint
    : action === "discard"
    ? t.discardHint
    : action === "leave"
    ? t.leaveHint
    : action === "draft" || action === "previous"
    ? t.recoverHint
    : "";
}
