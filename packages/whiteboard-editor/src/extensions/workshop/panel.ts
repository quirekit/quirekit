import { node, iconControl, panel, records } from "../../plugin";
import type { Board, WhiteboardControl } from "../../plugin";
import { mountWorkshopSurface } from "./surface";
import { objects, post } from "./model";
import { action, pollSection } from "./poll";
import { threads } from "./threads";

/** @param board - Page and room owning this transient panel. */
export function workshop(board: Board): void {
  if (board.composing || board.dragging) return;
  if (board.root.dataset.panel === "workshop") {
    board.closePanel();
    return;
  }
  const t = board.t.bind(board);
  const pane = panel(board, "workshop", t("工作坊", "Workshop"));
  const page = board.book.current.id;
  const share = node(board, "div", "qk-workshop-share");
  const scope = node(board, "div", "qk-workshop-row");
  const comments = node(board, "div", "qk-workshop-comments");
  const voting = node(board, "section", "qk-workshop-poll");
  const composer = node(board, "div", "qk-workshop-row");
  const field = node(board, "span", "qk-board-slot qk-workshop-input");
  const label = t("添加评论", "Add comment");
  let reply = "",
    target = "",
    timer = 0;
  const persistent: WhiteboardControl[] = [];
  if (!board.readOnly) {
    pane.querySelector("strong")!.after(share);
    pane.append(scope, composer);
    if (board.options.onControls)
      persistent.push({ target: field, label, kind: "field", value: "", placeholder: label, limit: 2000 });
    else {
      const input = node(board, "input");
      input.setAttribute("aria-label", label);
      input.placeholder = label;
      input.maxLength = 2000;
      field.append(input);
    }
    composer.append(field, iconControl(board, persistent, t("发送评论", "Send comment"), "send", send));
    field.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        send();
      }
    };
  }
  pane.append(voting, comments);
  /** Clear a draft only after committing it to the same live page. */
  function send(): void {
    const input = field.querySelector("input");
    if (!input || board.panel !== pane || board.book.current.id !== page) return;
    if (post(board, input.value, target, reply)) {
      input.value = "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (reply) respond("");
      input.focus();
    }
  }
  /** @param id - Root thread or empty for a new comment. */
  function respond(id: string): void {
    reply = id;
    refresh();
    field.querySelector("input")?.focus();
  }
  /** Keep the input node mounted while remote comments, ballots and presence change. */
  function refresh(): void {
    if (board.panel !== pane) return;
    if (board.book.current.id !== page) {
      board.closePanel();
      return;
    }
    board.win.clearInterval(timer);
    const labels = objects(board);
    const slots = [...persistent];
    if (!board.readOnly) {
      const chosen = [...board.selected].filter((id) => labels.has(id));
      target = chosen.length === 1 ? chosen[0]! : "";
      const caption = board.room
        ? t("退出协作", "Leave room")
        : board.options.transport
        ? t("加入协作", "Join room")
        : t("本机协作", "Share with tabs");
      const collaboration = board.services.collaboration;
      if (collaboration) share.replaceChildren(
        action(board, slots, caption, "users", () => {
          collaboration.toggle(board);
          refresh();
        })
      );
      const parent = records(board.scene)[reply];
      const subject =
        parent?.kind === "comment" ? t("回复 ", "Reply to ") + parent.author : labels.get(target) ?? t("本页", "Page");
      scope.replaceChildren(node(board, "strong", "qk-workshop-subject", subject));
      if (reply) scope.append(iconControl(board, slots, t("取消回复", "Cancel reply"), "close", () => respond("")));
    }
    timer = pollSection(board, slots, voting, labels, refresh);
    threads(board, slots, comments, labels, respond);
    board.options.onControls?.("workshop", slots);
  }
  board.selectionListeners.add(refresh);
  pane.addEventListener(
    "close",
    () => {
      board.selectionListeners.delete(refresh);
      board.win.clearInterval(timer);
      board.options.onControls?.("workshop", []);
    },
    { once: true }
  );
  mountWorkshopSurface(board, pane, share);
  refresh();
}
