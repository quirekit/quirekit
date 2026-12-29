import { sticky, node, button, iconControl, records } from "../../plugin";
import type { Board, WhiteboardControl } from "../../plugin";
import { ballot } from "./ballot";
import { v4 as uuid } from "uuid";
import { participant, update, vote } from "./model";

/** @param board - Host workspace. @param slots - Current panel portals. @param label - Command caption.
 * @param icon - Registry identity. @param execute - Click operation. @returns Local button or framework outlet. */
export function action(board: Board, slots: WhiteboardControl[], label: string, icon: string, execute: () => void): HTMLElement {
  if (!board.options.onControls) return button(board, label, icon, execute, true);
  const target = node(board, "span", "qk-board-slot");
  slots.push({ kind: "action", target, label, icon, execute });
  return target;
}

/** @param board - Current page. @param slots - Host mounts. @param section - Poll container.
 * @param labels - Visible items indexed once for this change. @param refresh - Rebuild after expiry.
 * @returns The active timer to cancel before re-rendering. */
export function pollSection(
  board: Board,
  slots: WhiteboardControl[],
  section: HTMLElement,
  labels: Map<string, string>,
  refresh: () => void
): number {
  const data = records(board.scene),
    t = board.t.bind(board);
  const poll = data.poll?.kind === "poll" ? data.poll : undefined;
  const active = poll && poll.until > Date.now();
  const items = new Map(board.scene.elements.filter((e) => !e.isDeleted).map((e) => [e.id, e]));
  const heading = node(board, "div", "qk-workshop-row");
  const title = node(
    board,
    "strong",
    "",
    active ? t("投票中", "Voting") : poll ? t("投票结果", "Results") : t("限时投票", "Timed vote")
  );
  let timer = 0;
  section.removeAttribute("aria-description");
  section.replaceChildren(heading);
  heading.append(title);
  if (poll && active) {
    const time = node(board, "span", "qk-vote-time");
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((poll.until - Date.now()) / 1000));
      time.textContent = t("剩余 ", "Left ") + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      if (!seconds) refresh();
    };
    timer = board.win.setInterval(tick, 1000);
    tick();
    heading.append(time);
    section.setAttribute("aria-description", t("每人一票，可改选", "One vote each. You can change it."));
    if (!board.readOnly)
      heading.append(iconControl(board, slots, t("结束投票", "End vote"), "square", () => vote(board, poll, "")));
  } else if (!board.readOnly) {
    // Imported diagrams include their wiring in the selection. Only propose the named nodes for voting.
    const eligible = [...labels.keys()].filter((id) => !["arrow", "line", "frame"].includes(items.get(id)!.type));
    const selected = eligible.filter((id) => board.selected.has(id));
    const notes = board.scene.elements.filter((item) => labels.has(item.id) && sticky(item)).map((item) => item.id);
    const multi = [...labels.keys()].filter((id) => board.selected.has(id)).length > 1;
    const choices = multi ? selected : notes.length > 1 ? notes : eligible;
    if (choices.length >= 2 && choices.length <= 100) {
      const start = () => update(board, "poll", { kind: "poll", id: uuid(), candidates: choices, until: Date.now() + 180000 });
      const scope = selected.length > 1 ? t("选区", "Selected") : notes.length > 1 ? t("便签", "Notes") : t("本页", "Page");
      heading.append(action(board, slots, t("开始投票", "Start vote"), "timer", start));
      if (!poll)
        section.append(
          node(board, "span", "qk-workshop-meta", scope + " · " + choices.length + t(" 项 · 3 分钟", " items · 3 min"))
        );
    } else if (!poll) section.append(node(board, "span", "qk-workshop-meta", t("请选择 2–100 个对象", "Select 2–100 objects")));
  }
  if (!poll) return timer;
  // Count only ballots for the displayed round. Layers can change or be removed remotely.
  const counts = new Map(poll.candidates.map((id) => [id, 0]));
  for (const value of Object.values(data)) {
    if (value.kind === "vote" && value.round === poll.id && counts.has(value.target))
      counts.set(value.target, counts.get(value.target)! + 1);
  }
  const own = data["vote:" + participant(board)];
  const results = [...counts];
  if (!active) results.sort((a, b) => b[1] - a[1]);
  const list = node(board, "div", "qk-vote-list");
  for (const [id, n] of results) {
    const text = labels.get(id);
    const chosen = own?.kind === "vote" && own.round === poll.id && own.target === id;
    const execute = active && text && !board.readOnly ? () => vote(board, poll, id) : undefined;
    list.append(ballot(board, slots, items.get(id), text ?? t("对象已删除", "Deleted item"), n, chosen, execute));
  }
  section.append(list);
  return timer;
}
