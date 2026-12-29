import { whiteboardWindowNote } from "@quirekit/whiteboard";
import type { Board } from "../session";
import { boxOf } from "../model/geometry";
import { workspace } from "../model/viewport";
import type { Box, Camera, Item, Point, Scene } from "../model/types";
import { restyleNote } from "../ui/format/notes";
import { button, node } from "../ui/dom";
import { windowLights } from "./lights";

/**
 * @param note - Rotated bounds in scene coordinates.
 * @param camera - Current projection to local CSS pixels.
 * @param midpoint - Center of the board in CSS pixels.
 * @returns An adjacent position for the full touch-sized group, or null when the note leaves the board.
 */
function outsideLights(note: Box, camera: Camera, midpoint: Point): Point | null {
  const left = camera.x + note.x * camera.k, top = camera.y + note.y * camera.k;
  const right = left + note.width * camera.k, bottom = top + note.height * camera.k;
  if (right < 0 || bottom < 0 || left > midpoint.x * 2 || top > midpoint.y * 2) return null;
  const view = workspace(midpoint, true);
  const edge = view.x + view.width, base = view.y + view.height;
  // Reserve three 32 × 36 touch targets plus the surrounding 3px inset without forcing layout on pan.
  const width = 102, height = 42;
  const x = Math.max(view.x, Math.min(edge - width, (left + right - width) / 2));
  const y = Math.max(view.y, Math.min(base - height, (top + bottom - height) / 2));
  if (right + 12 + width <= edge) return { x: Math.max(view.x, right + 12), y };
  if (left - 12 - width >= view.x) return { x: Math.min(edge - width, left - 12 - width), y };
  if (bottom + 12 + height <= base) return { x, y: Math.max(view.y, bottom + 12) };
  // Keep the handle above the selection reachable when a bottom dock forces the controls up.
  return { x, y: Math.max(view.y, Math.min(base, top - 40) - height) };
}

/**
 * @param board - Workspace lifetime and camera.
 * @returns One keyboard-accessible overlay for the current window, independent of total note count.
 */
export function noteWindow(board: Board) {
  let paper: Item | undefined;
  let minimized = false,
    reading = false;
  let fallback: HTMLDialogElement | undefined;
  const outlet = node(board, "div");
  board.root.append(outlet);
  const t = board.t.bind(board);
  let lights = makeLights();
  let english = board.english;
  /** @returns Localized window actions. */
  function makeLights() {
    const control = windowLights(
      board,
      t("关闭窗口，保留便签", "Close window, keep note"),
      t("收起内容", "Hide content"),
      () => {
        if (paper) restyleNote(board, paper, "plain");
      },
      () => {
        minimized = !minimized;
        control.amber.title = minimized ? t("展开内容", "Show content") : t("收起内容", "Hide content");
        control.amber.setAttribute("aria-label", control.amber.title);
        control.amber.setAttribute("aria-pressed", String(minimized));
        board.draw();
      },
      read
    );
    return control;
  }
  /** Return focus to the same note without changing source or viewport. */
  function close(): void {
    if (!reading) return;
    reading = false;
    board.options.onControls?.("note", []);
    fallback?.remove();
    fallback = undefined;
    if (lights.green.isConnected) lights.green.focus({ preventScroll: true });
  }
  /** Show unwrapped source text at a readable size, independent of canvas zoom. */
  function read(): void {
    if (!paper || reading) return;
    const caption = board.scene.elements.find(e => !e.isDeleted && e.type === "text" && e.containerId === paper?.id);
    const label = t("便签", "Sticky note"),
      text = String(caption?.originalText ?? caption?.text ?? "") || t("空白便签", "Empty note");
    reading = true;
    if (board.options.onControls) {
      board.options.onControls("note", [{ kind: "reader", target: outlet, label, text, close }]);
    } else {
      fallback = node(board, "dialog", "qk-board-note-reader");
      fallback.setAttribute("aria-label", label);
      fallback.append(button(board, t("退出全屏", "Exit full screen"), "close", close), node(board, "div", "qk-board-note-text", text));
      fallback.onclose = close;
      board.root.append(fallback);
      fallback.showModal();
    }
  }
  return (scene: Scene, width: number, height: number) => {
    const next =
      board.selected.size && !board.readOnly && !board.editing && !board.dragging
        ? scene.elements.find(e => board.selected.has(e.id) && whiteboardWindowNote(e) && !e.isDeleted && !e.locked)
        : undefined;
    if (next !== paper || english !== board.english) {
      close();
      minimized = false;
      lights.group.remove();
      english = board.english;
      paper = next;
      if (next) {
        lights = makeLights();
        lights.group.classList.add("qk-board-note-window");
        board.root.append(lights.group);
      }
    }
    if (!next) return;
    const { x, y, k } = board.camera;
    const w = next.width * k,
      h = next.height * k;
    const inside = w >= 128 && h >= 88;
    const anchor = inside
      ? { x: x + next.x * k + 10, y: y + next.y * k + 3 }
      : outsideLights(boxOf(next), board.camera, { x: width / 2, y: height / 2 });
    lights.group.hidden = !anchor;
    if (!anchor) return { id: next.id, minimized, inside };
    Object.assign(lights.group.style, {
      left: anchor.x + "px",
      top: anchor.y + "px",
      transformOrigin: w / 2 - 10 + "px " + (h / 2 - 3) + "px",
      transform: inside ? "rotate(" + Number(next.angle ?? 0) + "rad)" : "none"
    });
    lights.group.toggleAttribute("data-outside", !inside);
    return { id: next.id, minimized, inside };
  };
}
