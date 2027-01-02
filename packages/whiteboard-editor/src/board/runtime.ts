import {revealSource} from "./extensions/source";
import { mountWorkspaceNotice } from "./extensions/notice";
import { bindCommands } from "./extensions/commands";
import { bindTasks } from "./extensions/tasks";
import { exchangeInput } from "./files/exchange/scene";
import { records,withRecords } from "./workshop/records";
import { WhiteboardError, whiteboardMaximumBytes } from "@quirekit/whiteboard";
import { captureView, restoreView } from "./pages/bookmark";
import { importTopics } from "./files/topics/transfer";
import { Board } from "./session";
import { tools as paletteTools } from "./extensions/catalog";
import { controls } from "./ui/tools";
import { bindClipboard } from "./input/clipboard";
import { bindContext } from "./input/context/binding";
import { bindKeys } from "./input/keys";
import { bindPointer } from "./input/pointer/binding";
import { scopedScene } from "./model/subset";
import { validated } from "./model/scene";
import { resizeCamera, restoreCamera } from "./model/viewport";
import { screen } from "./render/screen";
import { renderer } from "./render/snapshot";
import type { WhiteboardEditor, WhiteboardEditorOptions } from "./types";

/** @param options - Host input. @returns Isolated browser workspace and document API. */
export function mount(options: WhiteboardEditorOptions): WhiteboardEditor {
  const board = new Board(options);
  try {
    return activate(board,options);
  } catch(error) {
    board.dispose();
    throw error;
  }
}

/** @param board - Parsed session. @param options - Host lifetimes. @returns A fully installed workspace. */
function activate(board: Board, options:WhiteboardEditorOptions):WhiteboardEditor{
  options.container.append(board.root);
  const tools = controls(board);
  board.port=bindCommands(board,tools.choose);
  board.adapters=bindTasks(board);
  board.registry.start();
  mountWorkspaceNotice(board);
  options.signal?.throwIfAborted();
  board.render = screen(board);
  // First use can fetch a local font subset after the canvas has already painted its fallback.
  board.owner.fonts?.addEventListener("loadingdone", event => {
    if (event.fontfaces.some(face => face.family.includes("QuireBoard "))) board.draw();
  }, { signal: board.lifetime.signal });
  bindPointer(board);
  bindContext(board, bindClipboard(board), tools.gallery);
  bindKeys(board, tools.shortcut);
  if (board.readOnly) board.tool = "hand";
  board.fit();
  let previous = board.midpoint;
  const resize = new ResizeObserver(() => {
    const next = board.midpoint;
    if (!next.x || !next.y || (previous.x === next.x && previous.y === next.y)) return;
    board.dismissContext?.();
    const from = previous;
    previous = next;
    // Preserve live input coordinates. Inactive pages restore their own scene anchor on demand.
    if (!board.editing && !board.dragging) {
      if (!from.x || !from.y || board.camera.fitted) return board.fit();
      board.camera = resizeCamera(board.camera, from, next, board.selected.size ? board.selection : []);
    }
    board.draw();
  });
  resize.observe(board.root);
  /** Close the current mount without altering other hosts. */
  function destroy(): void {
    resize.disconnect();
    options.signal?.removeEventListener("abort", destroy);
    board.dispose();
  }
  options.signal?.addEventListener("abort", destroy, { once: true });
  /** @param selection - Limit to selected placements. @returns A bounded editable source and the PNG rendered from it. */
  async function snapshotScope(selection: boolean) {
    if (board.dragging || board.composing) throw new WhiteboardError("composing", "请先完成当前输入");
    board.editing?.blur();
    const { pdf, active } = board.book.state;
    const paper = !selection && pdf ? { pdf, index: active } : undefined;
    return renderer(board.owner, board.registry.addInkRenderers, Infinity, paper)(
      scopedScene(board.scene, selection ? board.selection : undefined)
    );
  }
  return {
    // Public declarations narrow the dynamic dispatch table to the built-ins and the caller's tuple.
    ...board.port as unknown as Pick<WhiteboardEditor,"commands"|"can"|"chain"|"hasCommand">,
    ...board.adapters,
    fixedViewport: board.fixedViewport,
    get hasPdf() { return !!board.book.state.pdf; },
    inkRenderers: board.registry.addInkRenderers,
    on:board.registry.on,
    ...(board.services.collaboration && { connectRoom: (transport, baseline) => {
      if (board.lifetime.signal.aborted || board.dragging || board.composing) throw new WhiteboardError("composing", "请先完成当前输入");
      board.room?.close();
      const connection = board.services.collaboration!.join(board, transport, baseline);
      board.room = connection;
      board.publishSelection(board.selected);
      return () => {
        if (board.room !== connection) return;
        connection.close();
        board.publishSelection(board.selected);
      };
    } }),
    professionalFormats: !!board.services.conversion,
    captureDraft: () => board.capture(false),
    captureView: () => captureView(board),
    restoreView: view => restoreView(board, view),
    getScene: async () => board.capture(true)!,
    revealSource:source=>revealSource(board,source),
    getSelectedIds: pageId => !pageId || board.book.current.id === pageId ? [...board.selected] : [],
    objectName: kind => kind==="file" ? board.t("文件","File") : paletteTools.find(tool=>tool[0]===kind)?.[board.english?2:1],
    onPageChange:listener=>{
      let page=board.book.current;
      const notify=()=>{
        if(page===board.book.current)return;
        page=board.book.current;
        const source=page;
        listener(()=>structuredClone(source));
      };
      board.selectionListeners.add(notify);
      return ()=>board.selectionListeners.delete(notify);
    },
    onSelectionChange: listener => {
      board.selectionListeners.add(listener);
      return () => board.selectionListeners.delete(listener);
    },
    getPage: () => {
      if (board.dragging || board.composing) throw new WhiteboardError("composing", "请先完成当前输入");
      board.editing?.blur();
      return structuredClone(board.book.current);
    },
    applyPage: (original, scene, newTitle) => {
      if (
        board.readOnly ||
        board.dragging ||
        board.composing ||
        board.editing ||
        board.lifetime.signal.aborted ||
        scene.quirekitPages ||
        JSON.stringify(board.book.current) !== JSON.stringify(original)
      )
        return false;
      const next = withRecords(validated(structuredClone(scene)), newTitle === undefined ? records(board.scene) : {});
      if (newTitle !== undefined) board.transition(() => board.book.insert(next, newTitle));
      else board.commit(next, []);
      if (board.scene !== next) return false;
      board.fit();
      return true;
    },
    snapshotPage: () => snapshotScope(false),
    snapshotSelection: () => snapshotScope(true),
    snapshot: async () => renderer(board.owner, board.registry.addInkRenderers)(board.capture(true)!),
    insertTopics: file => importTopics(board, file),
    importScene: async source => {
      if (board.readOnly) throw new WhiteboardError("boardReadonly", "白板为只读");
      if (new Blob([source]).size > whiteboardMaximumBytes) throw new WhiteboardError("tooLarge", "白板超过 16 MB");
      const before = board.scene;
      const next = validated(await exchangeInput(board.owner, source));
      if (next.quirekitPages?.pdf) {
        const { verifyPdf } = await import("./pdf/file");
        await verifyPdf(next.quirekitPages.pdf);
      }
      if (board.lifetime.signal.aborted || board.readOnly || board.scene !== before || board.dragging || board.editing)
        throw new WhiteboardError("boardReadonly", "画布已改变，请重试");
      board.capture(true);
      board.clearWarning();
      board.transition(() => board.book.replace(next));
    },
    setTool: tool => tools.choose(tool),
    setReadOnly: value => {
      if (board.readOnly === value) return;
      board.cancel();
      board.editing?.blur();
      board.closePanel();
      board.sources.clear();
      board.readOnly = value;
      board.tool = value ? "hand" : "selection";
      board.select([]);
      board.render();
    },
    setFileSource: source => {
      if (board.lifetime.signal.aborted || source === board.sources.source) return;
      board.sources.replace(source);
      board.relations.reset();
      board.state();
    },
    setFileRelations: relations => {
      if (!board.lifetime.signal.aborted) board.relations.set(relations);
    },
    refreshFiles: ids => board.sources.views.refresh(ids),
    getView: () => board.view,
    onViewChange: listener => {
      board.viewListeners.add(listener);
      return () => board.viewListeners.delete(listener);
    },
    setEmbedOrigins: origins => {
      board.origins = origins;
      board.render();
    },
    setTheme: value => {
      board.dark = value === "dark";
      board.state();
    },
    setLocale: value => {
      if (board.english === value.startsWith("en")) return;
      board.english = value.startsWith("en");
      board.closePanel();
      board.state();
    },
    getViewport: () => (board.camera.fitted ? null : { point: board.at, k: board.camera.k }),
    restoreViewport: view => {
      if (board.dragging || board.editing || board.lifetime.signal.aborted) return;
      if (!Number.isFinite(view.point.x) || !Number.isFinite(view.point.y) || !Number.isFinite(view.k) || view.k < 0.01 || view.k > 12)
        return;
      board.camera = restoreCamera(view, board.midpoint);
      board.state();
    },
    fit: () => board.fit(),
    zoom: factor => board.zoom(factor),
    focus: () => board.root.focus({ preventScroll: true }),
    destroy
  };
}
