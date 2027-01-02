import { whiteboardPageLimit } from "@quirekit/whiteboard";
import type { QuireKitActionSheetAction, QuireKitMenuEntry } from "@quirekit/ui";
import { downloadWhiteboardFile } from "../../ui/download";
import type { Board } from "../session";
import { button } from "../ui/dom";
import { standalonePageTasks } from "./standalone";
import { present as presentBoard } from "../show/present";
import { replayInk } from "../show/playback";
import { pageName } from "./tiles";
import type { WhiteboardPageTask } from "./types";

/** @param board - Current workspace. @param inline - Inside the overview. @returns Shared page actions trigger. */
export function pageOptions(board: Board, inline = false): HTMLButtonElement {
  const trigger = button(board, board.t("页面选项", "Page options"), "moreHorizontal", () => open(board, trigger, inline), inline);
  trigger.classList.add("qk-board-page-menu");
  trigger.setAttribute("aria-haspopup", inline && useSheet(board) ? "dialog" : "menu");
  trigger.setAttribute("aria-expanded", "false");
  return trigger;
}

/** @param board - Mounted container. @returns Whether the compact dock has a component sheet host. */
function useSheet(board: Board): boolean {
  return !!board.options.onPageTask && (board.root.clientWidth <= 680 || board.root.clientHeight <= 520);
}

/** @param board - Active workspace. @param trigger - Real opener. @param inline - Keep an open overview on cancellation. */
function open(board: Board, trigger: HTMLButtonElement, inline: boolean): void {
  const expanded = trigger.getAttribute("aria-expanded") === "true";
  if (inline) board.dismissContext?.();
  else board.closePanel();
  if (expanded || board.composing || board.dragging || board.lifetime.signal.aborted) return;
  const { book, readOnly, root } = board;
  const state = book.state,
    { active, pages } = state;
  const name = pageName(board, active),
    t = board.t.bind(board);
  const present = board.options.onPageTask ?? standalonePageTasks(board, trigger);
  const commands = new Map<string, () => void>();
  const items: QuireKitMenuEntry[] = [],
    actions: QuireKitActionSheetAction[] = [];
  let current: WhiteboardPageTask | undefined;

  /** @returns The original control if it survives a refresh. */
  function returnFocus(): HTMLElement {
    if (trigger.isConnected) return trigger;
    const candidate = root.querySelector<HTMLElement>(inline ? ".qk-board-overview-picker button" : ".qk-board-pages .qk-board-page-menu");
    return candidate?.offsetWidth ? candidate : root;
  }
  /** @param task - Owning request. @returns Whether the page and its permissions still match. */
  function valid(task: WhiteboardPageTask): boolean {
    return current === task && !board.lifetime.signal.aborted && book.state === state && readOnly === board.readOnly;
  }
  /** Invalidate before notifying the host, including when an overlay closes during a page change. */
  function dismiss(): void {
    if (!current) return;
    current = undefined;
    if (board.dismissContext === dismiss) board.dismissContext = undefined;
    if (board.dismissPageDialog === dismiss) board.dismissPageDialog = undefined;
    trigger.setAttribute("aria-expanded", "false");
    present(undefined);
  }
  /** @param task - Only the current request may close and restore its opener. */
  function cancel(task: WhiteboardPageTask): void {
    if (current !== task) return;
    dismiss();
    restoreFocus();
  }
  /** Dialog disposal and the refreshed page controls finish before keyboard navigation resumes. */
  function restoreFocus(): void {
    board.win.requestAnimationFrame(() => {
      const focused = board.owner.activeElement;
      if (
        root.isConnected &&
        !board.dismissContext &&
        !board.dismissPageDialog &&
        (!focused || focused === board.owner.body || focused === root)
      )
        returnFocus().focus({ preventScroll: true });
    });
  }
  /** @param kind - Explicit editing or confirmation step. */
  function ask(kind: "rename" | "remove"): void {
    const rename = kind === "rename";
    const task: WhiteboardPageTask = {
      kind,
      name,
      value: book.current.title,
      limit: 80,
      label: rename ? t("重命名页面", "Rename page") : t("删除页面", "Delete page"),
      prompt: rename
        ? t("页面名称", "Page name")
        : t(`确定删除“${name}”吗？删除后可以撤销。`, `Delete “${name}”? You can undo this action.`),
      confirm: rename ? t("保存", "Save") : t("删除", "Delete"),
      cancel: t("取消", "Cancel"),
      close: () => cancel(task),
      /** @param value - Name from the input, unused by the delete action. */
      submit(value) {
        if (!valid(task)) return;
        dismiss();
        board.transition(() => book.change(kind, value));
        restoreFocus();
      }
    };
    current = task;
    board.dismissContext = undefined;
    board.dismissPageDialog = dismiss;
    trigger.setAttribute("aria-expanded", "false");
    present(task);
  }

  /** @param action - Shared row. @param execute - Current-page command. */
  function add(action: QuireKitActionSheetAction, execute: () => void): void {
    actions.push(action);
    items.push({ ...action, tone: action.danger ? "danger" : "neutral" });
    if (!action.disabled) commands.set(action.value, execute);
  }
  if (!readOnly) {
    add({ value: "rename", label: t("重命名", "Rename"), icon: "edit" }, () => ask("rename"));
    if (!state.pdf) add(
      { value: "duplicate", label: t("复制页面", "Duplicate page"), icon: "files", disabled: pages.length >= whiteboardPageLimit },
      () => board.transition(() => book.change("duplicate", name.slice(0, 72) + t(" 副本", " copy")))
    );
  }
  add({ value: "playback", label: t("笔迹回放", "Replay strokes"), icon: "history" }, () => replayInk(board));
  add({value:"present",label:t("开始演示","Present"),icon:"presentation"}, () => presentBoard(board));
  add({ value: "export", label: state.pdf ? t("仅导出本页批注","Export page marks only") : inline ? t("导出“" + name + "”", "Export “" + name + "”") : t("导出本页", "Export page"), icon: "download" }, () => {
    downloadWhiteboardFile(
      board.owner,
      new Blob([JSON.stringify(book.current.scene)], { type: "application/json" }),
      name + ".excalidraw"
    );
  });
  if (!readOnly && !state.pdf) {
    items.push({ kind: "separator", value: "danger", label: "" });
    add({ value: "remove", label: t("删除页面", "Delete page"), icon: "trash", danger: true, disabled: pages.length === 1 }, () =>
      ask("remove")
    );
  }
  // Position from the controls, independent of canvas zoom and scene coordinates.
  const rect = trigger.getBoundingClientRect();
  const sheet = useSheet(board);
  // Keep the touch sheet header short. Editing and deletion always use the full name.
  const letters = Array.from(name);
  const heading = sheet && letters.length > 22 ? letters.slice(0, 14).join("") + "…" + letters.slice(-6).join("") : name;
  const task: WhiteboardPageTask = {
    kind: sheet ? "sheet" : "menu",
    items,
    actions,
    name: heading,
    label: t("页面选项", "Page options"),
    width: board.english ? 184 : 164,
    placement: inline ? "bottom-start" : "top-end",
    point: inline ? { x: rect.left, y: rect.bottom } : { x: rect.right, y: trigger.parentElement!.getBoundingClientRect().top },
    close: () => cancel(task),
    /** @param value - The active command, ignoring disabled or stale choices. */
    select(value) {
      const run = commands.get(value);
      if (!run || !valid(task)) return;
      if (value === "rename" || value === "remove") return run();
      dismiss();
      run();
      returnFocus().focus({ preventScroll: true });
    }
  };
  current = task;
  board.dismissContext = dismiss;
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("aria-haspopup", sheet ? "dialog" : "menu");
  present(task);
}
