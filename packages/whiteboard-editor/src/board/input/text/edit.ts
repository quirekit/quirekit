import { v4 as uuid } from "uuid";
import { revealTextRow, textOffset } from "./caret";
import { bindTextIme } from "./ime";
import { placeFrame } from "./frame";
import { textGrip } from "./grip";
import { noteTape } from "../../library/catalog/notes";
import { createItem, layoutText, sticky } from "../../model/objects";
import { updateScene } from "../../model/scene";
import type { Item, Point } from "../../model/types";
import type { Board } from "../../session";
import { textFont } from "../../model/text/font";

/** @param board - Active workspace. */
export function positionText(board: Board): void {
  const input = board.editing;
  if (!input) return;
  const item = (board.preview ?? board.scene).elements.find(e => e.id === input.dataset.id) ?? board.emptyLabel;
  if (!item) return;
  const { x, y, k } = board.camera,
    size = Number(item.fontSize ?? 20);
  // Preserve the painted alignment anchor and rotation center even when a
  // single-character label needs extra room for a visible native caret.
  const hint = !input.value && input.placeholder && item.autoResize !== false;
  const width = Math.max(hint ? size * (board.english ? 5 : 5.5) : 1, item.width + 1);
  placeFrame(board, item, hint ? width : 0);
  const wrap = item.containerId || item.autoResize === false ? "soft" : "off";
  if (input.wrap !== wrap) {
    input.wrap = wrap;
    input.style.whiteSpace = wrap === "soft" ? "pre-wrap" : "pre";
  }
  const shift = (width - item.width) * (item.textAlign === "center" ? 0.5 : item.textAlign === "right" ? 1 : 0);
  Object.assign(input.style, {
    left: x + (item.x - shift) * k + "px",
    top: y + item.y * k + "px",
    width: width * k + "px",
    transformOrigin: (item.width / 2 + shift) * k + "px " + item.height / 2 * k + "px",
    height: (item.height + 2) * k + "px",
    textAlign: String(item.textAlign ?? "left"),
    font: "500 " + size * k + "px/" + Number(item.lineHeight ?? 1.25) + " " + textFont(item),
    caretColor: board.dark && !item.containerId ? "#edf1fa" : String(item.strokeColor ?? "#263750"),
    transform: "rotate(" + Number(item.angle ?? 0) + "rad)"
  });
}

/** @param board - Workspace. @param p - Text origin. @param target - Optional existing node. @param fresh - Shape created in the same operation. @param width - Explicit wrap width drawn by the user. */
export function editText(board: Board, p: Point, target?: Item, fresh = false, width?: number): void {
  if (board.readOnly || target?.locked) return;
  board.editing?.blur();
  const continuous = board.tool === "text";
  if (!continuous) board.choose("selection");
  board.select([]);
  const group = fresh && target && sticky(target) ? [uuid()] : undefined;
  const parent = target?.type === "text" ? undefined : target && group ? { ...target, groupIds: group } : target;
  const tape = group && parent && board.noteStyle === "tape" ? { ...noteTape(parent), groupIds: group } : undefined;
  const old = parent ? board.scene.elements.find(e => e.type === "text" && e.containerId === parent.id && !e.isDeleted) : target;
  const label: Item = old
    ? { ...old }
    : {
        ...createItem("text", p),
        ...(!parent && board.defaults.get("text")),
        ...(width ? { autoResize: false, width } : {}),
        ...(group ? { groupIds: group, fontSize: 21, lineHeight: 1.53 } : {}),
        ...(parent ? { containerId: parent.id, textAlign: "center", verticalAlign: "middle" } : { strokeColor: board.defaults.get("text")?.strokeColor ?? board.ink })
      };
  const input = board.owner.createElement("textarea");
  input.className = "qk-board-text";
  input.dataset.id = label.id;
  if (parent) input.dataset.parent = parent.id;
  else if (!label.containerId) input.placeholder = board.t("输入文字", "Type here");
  input.value = String(label.originalText ?? label.text ?? "");
  input.setAttribute("aria-label", board.t("编辑文字", "Edit text"));
  input.spellcheck = false;
  input.inputMode = "text";
  input.wrap = parent || label.autoResize === false || label.containerId ? "soft" : "off";
  if (input.wrap === "soft") input.style.whiteSpace = "pre-wrap";
  const initial = input.value;
  board.editing = input;
  board.root.dataset.editing = "";
  // The empty editor survives removal of the provisional scene. Keep its actual
  // alignment anchor, never the original pointer location inside the container.
  board.emptyLabel = layoutText({ ...label, originalText: "" }, parent);
  board.root.append(input);
  let lastOffset = 0;
  /** @param changed - Text edits may rewrap even if the native offset has not moved.
   * @returns Whether the camera moved to reveal the active end of the selection.
   */
  function followCaret(changed: boolean): boolean {
    const caret = input.selectionDirection === "backward" ? input.selectionStart : input.selectionEnd;
    if (board.editing !== input || (!changed && caret === lastOffset)) return false;
    lastOffset = caret;
    const current = (board.preview ?? board.scene).elements.find(item => item.id === label.id);
    return !!current && revealTextRow(board, current, input.value, caret);
  }
  /** @param notify - Record user input, keeping focus in the native IME. @param reveal - Follow the active end after restoring width. */
  function sync(notify: boolean, reveal = notify): void {
    const text = input.value;
    const additions: Item[] = fresh && parent ? [parent] : [];
    if (text) additions.push(layoutText({ ...label, originalText: text }, parent));
    else board.emptyLabel = layoutText({ ...label, originalText: "" }, parent);
    if (tape) additions.push(tape);
    board.preview = updateScene(board.scene, additions, old && !text ? new Set([old.id]) : undefined);
    if (reveal && text) followCaret(true);
    positionText(board);
    board.draw();
    if (notify && !board.composing) board.options.onChange?.();
  }
  const removeGrip =
    textGrip(board, label, reset => {
          sync(false, reset);
          if (!old && !input.value) board.preview = undefined;
          if (!board.dragging && input.value) board.options.onChange?.();
        }, !!(parent || label.containerId));
  const ime = bindTextIme(board, input, sync);
  input.onkeydown = event => {
    event.stopPropagation();
    if (!ime.owns(event) && (event.key === "Escape" || (event.key === "Enter" && (event.metaKey || event.ctrlKey)))) {
      event.preventDefault();
      input.blur();
      if (continuous) board.choose("selection");
      board.root.focus({ preventScroll: true });
    }
  };
  input.onblur = () => {
    ime.blur();
    removeGrip?.();
    const changed = input.value !== initial || fresh || (!!old && (old.x !== label.x || old.y !== label.y || old.width !== label.width || old.autoResize !== label.autoResize));
    if (changed && !board.preview) sync(false);
    const next = board.preview;
    board.editing = undefined;
    delete board.root.dataset.editing;
    board.emptyLabel = undefined;
    board.preview = undefined;
    input.remove();
    if (changed && next)
      board.commit(next, parent || input.value ? [parent?.id ?? label.id] : [], fresh ? "note" : continuous && !old ? "text" : undefined);
    board.state();
  };
  if (old) positionText(board);
  else {
    sync(false);
    if (!fresh) board.preview = undefined;
  }
  input.focus({ preventScroll: true });
  const offset = old ? textOffset(board.canvas, old, p, input.value) : 0;
  lastOffset = offset;
  input.setSelectionRange(offset, offset);
  // Entry keeps the original scene fixed. Follow subsequent native keyboard and
  // touch movements, including engines that only notify on key release.
  function moved(): void {
    if (!board.composing && followCaret(false)) board.draw();
  }
  input.addEventListener("selectionchange", moved);
  input.addEventListener("keyup", moved);
}
