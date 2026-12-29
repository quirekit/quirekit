import { sticky, records, validEntry, withRecords } from "../../plugin";
import type { Board, Poll, WorkshopEntry } from "../../plugin";
import { v4 as uuid } from "uuid";
import { whiteboardNoteTapes } from "@quirekit/whiteboard";

const guests = new WeakMap<Board, string>();

/** @param board - Live session. @returns A host account key or a tab-local guest identifier scoped to this document. */
export function participant(board: Board): string {
  const account = board.options.transport?.participantId;
  if (account && account.length <= 240) return account;
  let id = guests.get(board);
  if (!id) {
    id = uuid();
    try {
      const key = "quirekit:guest:" + board.options.document.id;
      const prior = board.win.sessionStorage.getItem(key);
      if (prior && prior.length <= 240) id = prior;
      else board.win.sessionStorage.setItem(key, id);
    } catch {
      /* A private tab can still participate for the lifetime of this board. */
    }
    guests.set(board, id);
  }
  return id;
}

/** @param board - The current page. @returns Display labels by durable ID, excluding child text and decorative tape. */
export function objects(board: Board): Map<string, string> {
  const items = board.scene.elements.filter((item) => !item.isDeleted);
  const strips = new Set(whiteboardNoteTapes(items).values());
  const captions = new Map<string, string>();
  const labels = new Map<string, string>();
  const t = board.t.bind(board);
  const names: Record<string, string> = {
    rectangle: t("矩形", "Rectangle"),
    ellipse: t("椭圆", "Ellipse"),
    diamond: t("菱形", "Diamond"),
    image: t("图片", "Image"),
    frame: t("画框", "Frame"),
    arrow: t("箭头", "Arrow"),
    freedraw: t("笔迹", "Stroke"),
    line: t("线条", "Line")
  };
  for (const item of items)
    if (item.type === "text")
      captions.set(String(item.containerId || item.id), String(item.originalText ?? item.text ?? "").trim());
  for (const item of items) {
    if (item.containerId || strips.has(item)) continue;
    const name = sticky(item) ? t("便签", "Note") : names[item.type] ?? t("对象", "Object");
    labels.set(item.id, captions.get(item.id) || name + " " + (labels.size + 1));
  }
  return labels;
}

/** @param board - Session. @param key - Register key. @param value - Its replacement, absent to retract a ballot.
 * @returns Whether the local operation entered the page history. */
export function update(board: Board, key: string, value?: WorkshopEntry): boolean {
  if (board.readOnly || board.dragging || board.editing || board.composing || (value && !validEntry(key, value))) return false;
  const next = { ...records(board.scene) };
  if (value) next[key] = value;
  else delete next[key];
  if (Object.keys(next).length > 4000) {
    board.warn(board.t("本页讨论已满", "Discussion limit reached."));
    return false;
  }
  const result = withRecords(board.scene, next);
  board.commit(result);
  return board.scene === result;
}

/** @param board - Participant's workspace. @param text - Typed feedback. @param target - Selected object, empty for page.
 * @param reply - Optional root thread ID. @returns Whether the input can now be cleared. */
export function post(board: Board, text: string, target: string, reply: string): boolean {
  const parent = records(board.scene)[reply];
  if (!text.trim() || (reply && parent?.kind !== "comment")) return false;
  const name =
    board.options.transport?.name?.trim() ||
    (board.options.transport?.participantId
      ? board.t("成员", "Member")
      : board.t("访客 ", "Guest ") + participant(board).slice(0, 4));
  return update(board, "comment:" + uuid(), {
    kind: "comment",
    text: text.trim(),
    target: parent?.kind === "comment" ? parent.target : target,
    reply,
    time: Date.now(),
    author: name.slice(0, 128)
  });
}

/** @param board - Active page. @param poll - Round shown to the voter. @param target - Live object, or empty to stop the round. */
export function vote(board: Board, poll: Poll, target: string): void {
  const current = records(board.scene);
  if (current.poll !== poll || Date.now() >= poll.until) return;
  if (!target) {
    update(board, "poll", { ...poll, until: Date.now() });
    return;
  }
  if (!poll.candidates.includes(target) || !objects(board).has(target)) return;
  const key = "vote:" + participant(board),
    prior = current[key];
  const retract = prior?.kind === "vote" && prior.round === poll.id && prior.target === target;
  update(board, key, retract ? undefined : { kind: "vote", target, round: poll.id });
}
