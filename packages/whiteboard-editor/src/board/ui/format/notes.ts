import { whiteboardNoteTapes, whiteboardRecord, whiteboardWindowNote } from "@quirekit/whiteboard";
import { v4 as uuid } from "uuid";
import { noteTape } from "../../library/catalog/notes";
import { groups } from "../../model/objects";
import { updateScene } from "../../model/scene";
import type { Item } from "../../model/types";
import type { Board } from "../../session";
import type { WhiteboardFormat } from "../../types";
import { node } from "../dom";

/** @param board - Scene owner. @param paper - Live note. @param style - New appearance. */
export function restyleNote(board: Board, paper: Item, style: Board["noteStyle"]): void {
  if (board.dragging || board.readOnly || !board.scene.elements.includes(paper) || !whiteboardRecord(paper.customData)) return;
  const tape = whiteboardNoteTapes(board.scene.elements).get(paper.id);
  const label = board.scene.elements.find(e => !e.isDeleted && e.type === "text" && e.containerId === paper.id);
  if (paper.locked || label?.locked || tape?.locked) return;
  const groupIds = groups(paper).length ? groups(paper) : [uuid()];
  const next = { ...paper, groupIds, customData: { ...paper.customData, noteStyle: style } };
  const changes: Item[] = [next];
  if (label && !groups(paper).length) changes.push({ ...label, groupIds });
  if (style === "tape" && !tape) changes.push(noteTape(next));
  board.commit(updateScene(board.scene, changes, tape && style !== "tape" ? new Set([tape.id]) : undefined), [paper.id]);
}

/** @param board - Live workspace. @param bar - Active toolbar. @param controls - Host bindings. @param paper - Omitted when choosing a drawing default. */
export function notePicker(board: Board, bar: HTMLElement, controls: WhiteboardFormat[], paper?: Item): void {
  const target = node(board, "span", "qk-board-slot qk-board-note-design");
  const t = board.t.bind(board);
  const label = t("便签外观", "Note appearance");
  target.title = label;
  target.style.setProperty("--board-note-width", board.english ? "96px" : "76px");
  const items = [
    { value: "tape", label: t("胶带", "Taped") },
    { value: "plain", label: t("普通", "Plain") },
    { value: "window", label: t("窗口", "Window") }
  ];
  const value = paper
    ? whiteboardWindowNote(paper)
      ? "window"
      : whiteboardNoteTapes(board.selection).has(paper.id)
      ? "tape"
      : "plain"
    : board.noteStyle;
  /** @param style - An existing note changes independently of the next drawing default. */
  function commit(style: string | null): void {
    if (!bar.isConnected || board.readOnly || style === value || (style !== "tape" && style !== "plain" && style !== "window")) return;
    if (paper) restyleNote(board, paper, style);
    else {
      board.noteStyle = style;
      board.refresh();
      board.root.focus({ preventScroll: true });
    }
  }
  if (board.options.onControls) controls.push({ kind: "appearance", label, width: board.english ? "108px" : "92px", items, value, commit });
  else {
    const select = node(board, "select");
    select.setAttribute("aria-label", label);
    for (const item of items) select.append(new Option(item.label, item.value));
    select.value = value;
    select.onchange = () => commit(select.value);
    target.append(select);
  }
  if (!board.options.onControls) bar.append(target);
}
