import { whiteboardMaximumBytes } from "@quirekit/whiteboard";
import type { TaskContext, TaskOptions } from "@quirekit/whiteboard-core";
import { validated } from "../model/scene";
import { boxOf } from "../model/geometry";
import { scopedScene } from "../model/subset";
import { taskSource } from "./source";
import { renderer } from "../render/snapshot";
import type { Board } from "../session";

/** @param board - Owner. @param signal - Optional caller cancellation. @param run - Asynchronous work for one revision.
 * @returns The result only while the same page is current. A slow consumer cannot overwrite intervening edits. */
async function guarded<R>(
  board: Board,
  signal: AbortSignal | undefined,
  run: (signal: AbortSignal) => Promise<R>
): Promise<R> {
  const lifetime = board.lifetime.signal;
  const controller = new AbortController();
  const abort = () => controller.abort();
  const page = board.book.current;
  const busy = () => board.editing || board.dragging || board.pendingPath || board.composing;
  lifetime.throwIfAborted();
  signal?.throwIfAborted();
  if (busy()) throw new Error("whiteboard input in progress");
  lifetime.addEventListener("abort", abort, { once: true });
  signal?.addEventListener("abort", abort, { once: true });
  const off = board.registry.on("transaction", abort);
  const changed = () => {
    if (board.book.current !== page) abort();
  };
  board.selectionListeners.add(changed);
  try {
    const cancelled = new Promise<never>((_, reject) =>
      controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true })
    );
    const result = await Promise.race([run(controller.signal), cancelled]);
    controller.signal.throwIfAborted();
    if (busy() || board.book.current !== page) throw new Error("stale whiteboard task");
    return result;
  } finally {
    board.selectionListeners.delete(changed);
    off();
    signal?.removeEventListener("abort", abort);
    lifetime.removeEventListener("abort", abort);
  }
}

/** @param board - Isolated session. @returns Scoped tasks and explicit file adapters. */
export function bindTasks(board: Board) {
  const registry = board.registry;
  /** @param options - Explicit page or selection. @param run - Read-only work.
   * @returns Task output without implicit mutation or network access. */
  async function read<R>(options: TaskOptions, run: (context: TaskContext) => Promise<R>): Promise<R> {
    if (options?.scope !== "selection" && options?.scope !== "page") throw new Error("missing whiteboard scope");
    return guarded(board, options.signal, (signal) => {
      // Freeze the source of both views now. Never pass live elements or widen an empty selection.
      const source = taskSource(board, options.scope);
      const scene = structuredClone(
        scopedScene(board.scene, options.scope === "selection" ? board.selection : undefined)
      );
      let image: Promise<string> | undefined;
      return run({
        source,
        pageId: source.pageId,
        signal,
        scene: structuredClone(scene),
        objectBounds: () => scene.elements.map(boxOf),
        async previewRegion(numbers, maxScale) {
          signal.throwIfAborted();
          if (!numbers.length || numbers.length > scene.elements.length || !Number.isFinite(maxScale) || maxScale <= 0)
            throw new RangeError("invalid preview region");
          const items = numbers.map((n, i) => {
            const item = scene.elements[n - 1];
            if (!Number.isInteger(n) || !item || n <= (numbers[i - 1] ?? 0)) throw new RangeError("invalid preview order");
            return item;
          });
          // Keep source numbers and pixels aligned even when the user subsequently changes the viewport.
          const subset = scopedScene(scene, items);
          const image = await renderer(board.owner, board.registry.addInkRenderers, maxScale)(subset);
          signal.throwIfAborted();
          return image.preview.dataUrl;
        },
        preview: async () => {
          signal.throwIfAborted();
          image ??= renderer(board.owner, board.registry.addInkRenderers)(scene).then((result) => result.preview.dataUrl);
          const data = await image;
          signal.throwIfAborted();
          return data;
        }
      });
    });
  }
  const tasks: Record<string, (options: TaskOptions) => Promise<unknown>> = Object.create(null);
  for (const [name, handler] of registry.addTasks)
    tasks[name] = (options) => read(options, (context) => handler(context, options as never));
  return {
    tasks: Object.freeze(tasks),
    /** @param format - Registered writer. @param options - Explicit source. @returns Detached export. */
    async exportFile(format: string, options: TaskOptions): Promise<Blob> {
      const writer = registry.addExporters.get(format);
      if (!writer) throw new Error("unknown whiteboard writer: " + format);
      return read(options, writer.write);
    },
    /** @param format - Registered reader. @param file - Source file. @param signal - Caller cancellation.
     * @returns Whether the entire imported document was installed as one undoable edit. */
    async importFile(format: string, file: File, signal?: AbortSignal): Promise<boolean> {
      const reader = registry.addImporters.get(format);
      if (!reader) throw new Error("unknown whiteboard reader: " + format);
      if (board.readOnly || file.size > whiteboardMaximumBytes) return false;
      const before = board.book.state;
      const next = await guarded(board, signal, async (active) =>
        validated(structuredClone(await reader.read(file, active)))
      );
      if (
        board.readOnly ||
        board.book.state !== before ||
        board.lifetime.signal.aborted ||
        signal?.aborted ||
        board.editing ||
        board.dragging
      )
        return false;
      board.transition(() => board.book.replace(next));
      return board.book.state !== before;
    }
  };
}
