import { exchangeInput } from "../files/exchange/scene";
import { v4 as uuid } from "uuid";
import { whiteboardMaximumBytes, whiteboardRecord } from "@quirekit/whiteboard";
import { centered, createItem, layoutText } from "../model/objects";
import { updateScene, validated } from "../model/scene";
import type { Point } from "../model/types";
import type { Board } from "../session";
import { insertImage, selectionAction } from "./actions";

const mime = "application/x-quirekit-whiteboard";

/** @param board - Receiving workspace. @param raw - Portable selected shapes. @param at - Desired scene center. */
async function pasteShapes(board: Board, raw: string, at: Point): Promise<void> {
  try {
    if (raw.length > whiteboardMaximumBytes) throw new Error("size");
    const before = board.scene;
    const source = validated(await exchangeInput(board.owner, raw));
    if (board.lifetime.signal.aborted || board.readOnly || board.scene !== before || board.dragging || board.editing) return;
    if (source.quirekitPages || !source.elements.length) throw new Error("fragment");
    const additions = centered(source.elements, at);
    // Pages have independent file namespaces. A paste must never replace the destination's existing image.
    const files = { ...board.scene.files };
    const aliases = new Map<string, string>();
    for (const item of additions) {
      if (item.type !== "image" || typeof item.fileId !== "string") continue;
      const id = item.fileId,
        incoming = source.files[id],
        prior = files[id];
      if (!whiteboardRecord(incoming)) throw new Error("file");
      if (!prior) files[id] = incoming;
      else if (whiteboardRecord(prior) && prior.dataURL !== incoming.dataURL) {
        const fresh = aliases.get(id) ?? uuid();
        aliases.set(id, fresh);
        files[fresh] = { ...incoming, id: fresh };
        item.fileId = fresh;
      }
    }
    board.choose("selection");
    board.commit(
      updateScene({ ...board.scene, files }, additions),
      additions.map(e => e.id)
    );
  } catch {
    board.warn(board.t("粘贴的图形无效", "Unable to paste these shapes."));
  }
}

/** @param board - Receiving workspace. @param text - Plain text only. @param at - Text origin. */
function pasteText(board: Board, text: string, at: Point): void {
  if (!text) return;
  if(text.length<=whiteboardMaximumBytes && /^\s*\{/.test(text)){
    try{
      const value:unknown=JSON.parse(text);
      if(whiteboardRecord(value)&&value.type==="excalidraw/clipboard"){
        pasteShapes(board,JSON.stringify({type:"excalidraw",version:2,source:"clipboard",elements:value.elements,files:value.files??{},appState:{}}),at);
        return;
      }
    }catch{ /* Ordinary text can begin with a brace. */ }
  }
  if(/^\s*<svg[\s>]/i.test(text))return void insertImage(board,new File([text],"image.svg",{type:"image/svg+xml"}),at);
  const plain = () => {
    const label = layoutText({ ...createItem("text", at), originalText: text });
    board.choose("selection");
    board.commit(updateScene(board.scene, [label]), [label.id]);
  };
  const rows = board.services.conversion?.rows(text) ?? 0;
  if (rows >= 2 && board.tableMenu) board.tableMenu(text, rows, plain);
  else plain();
}

/** @param board - Workspace owner. @returns Menu operations sharing the keyboard clipboard format. */
export function bindClipboard(board: Board) {
  const { root, owner } = board;
  let fragment = "";
  // Browsers expose custom event formats to keyboard paste but often omit them from async reads.
  // Keep only the current mount's successful copy until clipboard ownership can have changed.
  /** Release the cached selection on a change of clipboard owner. */
  const clear = () => {
    fragment = "";
  };
  const options = { signal: board.lifetime.signal, capture: true };
  owner.addEventListener("copy", clear, options);
  owner.addEventListener("cut", clear, options);
  board.win.addEventListener("blur", clear, { signal: board.lifetime.signal });
  /** @returns Whether another input owner must handle this event. */
  const busy = () => board.lifetime.signal.aborted || !!board.editing || !!board.panel || board.dragging || board.composing;

  /** @param event - Native selection transfer, keyboard or explicit menu write. */
  function write(event: ClipboardEvent): void {
    const data = event.clipboardData;
    if (!data || busy() || !board.selected.size) return;
    event.preventDefault();
    event.stopPropagation();
    const elements = board.selection,
      fileIds = new Set(elements.map(e => e.fileId));
    const files = Object.fromEntries(Object.entries(board.scene.files).filter(([id]) => fileIds.has(id)));
    const raw = JSON.stringify({ type: "excalidraw", version: 2, source: "quirekit", elements, files, appState: {} });
    data.setData(mime, raw);
    const exchange=JSON.stringify({type:"excalidraw/clipboard",elements,files});
    data.setData("application/vnd.excalidraw+json",exchange);
    data.setData("text/plain",elements.length===1 && elements[0]!.type==="text"
      ? String(elements[0]!.originalText??elements[0]!.text??"") : exchange);
    if (data.getData(mime) !== raw) return;
    fragment = raw;
    if (event.type === "cut") selectionAction(board, "delete");
  }
  root.oncopy = root.oncut = write;
  root.onpaste = event => {
    const data = event.clipboardData;
    if (!data || board.readOnly || busy()) return;
    event.preventDefault();
    event.stopPropagation();
    const raw = data.getData(mime);
    fragment = raw;
    const text = data.getData("text/plain");
    if (raw) void pasteShapes(board, raw, board.at);
    else if (data.getData("application/vnd.excalidraw+json")) pasteText(board,data.getData("application/vnd.excalidraw+json"),board.at);
    else if(data.getData("image/svg+xml"))pasteText(board,data.getData("image/svg+xml"),board.at);
    else if (text.includes("\t") && board.services.conversion?.rows(text)) pasteText(board, text, board.at);
    else if (data.files[0]) void insertImage(board, data.files[0], board.at);
    else pasteText(board, data.getData("text/plain"), board.at);
  };

  /** @param cut - Remove only after the browser accepted the native format. */
  function copy(cut: boolean): void {
    if (busy() || !board.selected.size || (cut && board.readOnly)) return;
    clear();
    // A non-editable canvas can dispatch copy on the document body. Limit interception to this synchronous request.
    owner.addEventListener("copy", write, true);
    try {
      if (!owner.execCommand("copy") || !fragment) throw new Error("copy");
      if (cut) selectionAction(board, "delete");
    } catch {
      clear();
      board.warn(board.t("无法复制，请使用键盘快捷键", "Use the keyboard shortcut to copy."));
    } finally {
      owner.removeEventListener("copy", write, true);
    }
  }

  /** @param at - Captured scene target. @returns Completion of an explicit menu paste. */
  async function paste(at: Point): Promise<void> {
    if (board.readOnly || busy()) return;
    if (fragment) return pasteShapes(board, fragment, at);
    const {
      selected,
      book: { current }
    } = board;
    /** @returns Whether this paste still targets its original writable selection. */
    const valid = () => !busy() && !board.readOnly && selected === board.selected && current === board.book.current;
    try {
      const clipboard = board.win.navigator.clipboard;
      const item = clipboard.read && (await clipboard.read())[0];
      const image = item && item.types.find(type => /^image\/(png|webp|gif|jpeg|svg\+xml)$/.test(type));
      if (item && image) {
        const data = await item.getType(image);
        if (valid()) await insertImage(board, new File([data], "image", { type: image }), at);
      } else {
        const text = item ? await (await item.getType("text/plain")).text() : await clipboard.readText();
        if (valid()) pasteText(board, text, at);
      }
    } catch {
      if (valid()) board.warn(board.t("无法读取剪贴板，请按 ⌘ / Ctrl + V 粘贴", "Use ⌘ / Ctrl + V to paste."));
    }
  }
  return { copy, paste };
}
