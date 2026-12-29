import { iconControl, node, records } from "../../plugin";
import type { Board, WhiteboardControl, Remark } from "../../plugin";
import { update } from "./model";

/** @param board - Current page. @param slots - Portal targets.
 * @param list - Thread list. @param labels - Live labels indexed by object ID.
 * @param respond - Set or clear the current composer thread. */
export function threads(
  board: Board,
  slots: WhiteboardControl[],
  list: HTMLElement,
  labels: Map<string, string>,
  respond: (id: string) => void
): void {
  const data = records(board.scene);
  const t = board.t.bind(board);
  const roots: [string, Remark][] = [];
  const replies = new Map<string, Remark[]>();
  for (const [id, note] of Object.entries(data)) {
    if (note.kind !== "comment") continue;
    if (!note.reply || data[note.reply]?.kind !== "comment") roots.push([id, note]);
    else {
      const thread = replies.get(note.reply) ?? [];
      thread.push(note);
      replies.set(note.reply, thread);
    }
  }
  list.replaceChildren();
  for (const [id, note] of roots.sort((a, b) => b[1].time - a[1].time)) {
    const entry = node(board, "article", "qk-workshop-thread");
    const heading = node(board, "div", "qk-workshop-row");
    const subject = note.target ? labels.get(note.target) ?? t("对象已删除", "Deleted item") : t("本页", "Page");
    const state = data["resolved:" + id];
    const closed = state?.kind === "resolved" && state.value;
    heading.append(node(board, "strong", "qk-workshop-subject", subject));
    /** @param label - Accessible name. @param icon - Shared glyph. @param run - Bound to this thread only. */
    function command(label: string, icon: string, run: () => void): void {
      heading.append(iconControl(board, slots, label, icon, run));
      if (board.options.onControls) slots.at(-1)!.key = id + ":" + icon;
    }
    if (labels.has(note.target))
      command(t("定位评论对象", "Show object"), "locateFixed", () => {
        board.closePanel();
        board.select([note.target]);
        board.fit(board.selection);
        board.root.focus({ preventScroll: true });
      });
    if (closed) heading.append(node(board, "span", "qk-workshop-meta", t("已解决", "Resolved")));
    if (!board.readOnly) {
      if (!closed) command(t("回复", "Reply"), "reply", () => respond(id));
      command(closed ? t("重新打开", "Reopen") : t("标为已解决", "Resolve"), closed ? "rotateCcw" : "check", () => {
        update(board, "resolved:" + id, { kind: "resolved", value: !closed });
      });
    }
    entry.append(heading);
    for (const reply of [note, ...(replies.get(id) ?? []).sort((a, b) => a.time - b.time)]) {
      const row = node(board, "div", "qk-thread-note");
      const stamp = new Date(reply.time).toLocaleString(board.english ? "en" : "zh-CN", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
      row.append(node(board, "span", "qk-workshop-meta", reply.author + " · " + stamp), node(board, "div", "", reply.text));
      entry.append(row);
    }
    list.append(entry);
  }
}
