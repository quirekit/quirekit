import { finishPath } from "./pointer/polyline";
import { neighbor } from "./structure";
import { transferStyle } from "../model/styles";
import { fileCard } from "../files/reference";
import { editableTarget } from "../model/objects";
import { scenePoint } from "../model/geometry";
import { canvasPoint } from "./coordinates";
import type { Board } from "../session";
import { help } from "../ui/palette";
import { searchBoard } from "../ui/search";
import { insertImage, nudge, selectAll, selectionAction } from "./actions";
import {commands} from "../ui/navigation/commands";
import { editText } from "./text";

/** @param board - Workspace. @param shortcut - Tool dispatcher. */
export function bindKeys(board: Board, shortcut: (key: string) => boolean): void {
  const { root } = board;
  root.addEventListener("keydown", event => {
    if (event.isComposing || (event.target instanceof Element && event.target.closest(".qk-board-size, .qk-board-brush, .qk-board-note-design, .qk-board-connector, .qk-board-web-modes, dialog"))) return;
    const key = event.key.toLowerCase(),
      mod = event.metaKey || event.ctrlKey;
    if (key === "escape") {
      if (board.panel) board.closePanel();
      else if(board.innerGroup && !board.dragging)selectionAction(board,"outside");
      else {
        board.cancel();
        board.select([]);
        board.choose("selection");
      }
      root.focus({ preventScroll: true });
    } else if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement ||
      (event.target instanceof HTMLElement && event.target.isContentEditable) || board.editing || board.dragging) return;
    else if (board.pendingPath && key==="enter")finishPath(board);
    else if (board.pendingPath && key==="backspace"){
      board.pendingPath.points.pop();
      if(!board.pendingPath.points.length)board.pendingPath=undefined;
      board.draw();
    }
    else if (key === "?") help(board);
    else if (mod && key === "k") commands(board);
    else if (mod && key === "f") searchBoard(board);
    else if (board.fixedViewport && ["0", "+", "=", "-"].includes(key)) return;
    else if (key === "0") board.fit();
    else if (key === "+" || key === "=" || key === "-") board.zoom(key === "-" ? 0.8 : 1.25);
    else if (!board.panel && !board.selected.size && !mod && !event.altKey && (key==="arrowleft" || key==="arrowright") && board.book.state.pages.length>1)
      board.transition(()=>board.book.go(board.book.state.active+(key==="arrowleft"?-1:1)),true);
    else if (board.readOnly || board.panel) return;
    else if (mod && (key === "z" || key === "y")) board.history(event.shiftKey || key === "y");
    else if((mod||event.altKey)&&key.startsWith("arrow")) neighbor(board,key,mod);
    else if (mod && key === "a") selectAll(board);
    else if (mod && event.altKey && (key === "c" || key === "v")) transferStyle(board,key === "v");
    else if (mod && key === "d") selectionAction(board, "duplicate");
    else if (mod && key === "g") selectionAction(board, event.shiftKey ? "ungroup" : "group");
    else if (!mod && !event.altKey && ["[", "]", "{", "}"].includes(key)) {
      const up = key === "]" || key === "}";
      selectionAction(board, event.shiftKey ? (up ? "front" : "back") : up ? "raise" : "lower");
    } else if (key === "delete" || key === "backspace") selectionAction(board, "delete");
    else if (key === "enter" && event.target === root && board.selection.length) {
      const item = editableTarget(board.selection);
      if (!item) return;
      if (fileCard(item)) void board.sources.open(item);
      else if (["rectangle", "ellipse", "diamond", "text", "line", "arrow"].includes(item.type)) editText(board, item, item);
    } else if (key.startsWith("arrow")) {
      const d = event.shiftKey ? 10 : 1;
      nudge(board, key === "arrowleft" ? -d : key === "arrowright" ? d : 0, key === "arrowup" ? -d : key === "arrowdown" ? d : 0);
    } else if (mod || event.altKey || !shortcut(key)) return;
    event.preventDefault();
    event.stopPropagation();
  });
  root.ondragover = event => event.preventDefault();
  root.ondrop = event => {
    event.preventDefault();
    event.stopPropagation();
    const file = event.dataTransfer?.files[0];
    const point = canvasPoint(board.canvas, { x: event.clientX, y: event.clientY });
    if (file) void insertImage(board, file, scenePoint(board.camera, point));
  };
}
