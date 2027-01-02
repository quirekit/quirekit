import { insertImage } from "../input/actions";
import { area } from "../model/geometry";
import { createItem } from "../model/objects";
import { updateScene } from "../model/scene";
import type { Item, Point } from "../model/types";
import type { Board } from "../session";
import { node, panel } from "../ui/dom";
import { fileDetails } from "./panel";
import { fileCard, locate, readReference, referenceFor } from "./reference";
import type { WhiteboardFileAction, WhiteboardFileReference, WhiteboardFileSource } from "./types";
import { FileViews } from "./views";

const cardWidth = 272, cardHeight = 120, maximumCards = 200;

/** One optional service per workspace. Only the opaque locator crosses the history or export boundary. */
export class FileSession {
  readonly views: FileViews;
  private request: AbortController | undefined;
  private opening: string | undefined;

  /** @param board - Mount owner. */
  constructor(private readonly board: Board) {
    this.views = new FileViews(board);
  }

  /** @returns Current host capabilities. */
  get source(): WhiteboardFileSource | null | undefined {
    return this.views.source;
  }

  /** @param source - Replacement permissions. Existing content belongs to the previous ones. */
  replace(source: WhiteboardFileSource | null | undefined): void {
    this.clear();
    this.views.source = source;
  }

  /** End the user request and close its panel. */
  private release(): void {
    this.request?.abort();
    this.request = undefined;
    this.opening = undefined;
    if (this.board.root.dataset.panel === "file-info") this.board.closePanel();
  }

  /** Abort before releasing any display capabilities on a permission change. */
  clear(): void {
    this.release();
    this.views.clear();
  }

  /** Cancel work belonging to the previous page. */
  leave(): void {
    this.release();
    this.views.leave();
  }

  /** Reconcile removed or replaced cards after an edit. */
  prune(): void {
    const { board } = this;
    this.views.prune();
    const id = board.panel?.dataset.file;
    if (!id) return;
    const item = board.scene.elements.find(e => e.id === id && !e.isDeleted);
    if ((item && locate(item)?.key) !== board.panel?.dataset.locator) board.closePanel();
  }

  /** @param item - Selected placement. @returns Whether the current service owns the locator and can resolve it. */
  available(item: Item): boolean {
    const ref = referenceFor(item);
    return !!ref && !!this.source?.resolve && this.source.namespace === ref.namespace;
  }

  /** @param item - Selected placement. @returns Host commands for it, or none in a locked workspace. */
  actions(item: Item): readonly WhiteboardFileAction[] {
    const ref = referenceFor(item), { source } = this;
    return ref && source?.act && source.namespace === ref.namespace && !this.board.readOnly ? source.actions?.(ref) ?? [] : [];
  }

  /** @param item - Selected placement. @param value - Chosen host command. @returns Completion of the host task. */
  async act(item: Item, value: string): Promise<void> {
    const ref = referenceFor(item);
    if (ref) await this.perform(signal => this.source?.act?.(value, ref, signal));
  }

  /** @param items - Objects the user just deleted. Tell the host which of its cards left the board. */
  removed(items: readonly Item[]): void {
    const { board, source } = this;
    if (!source?.removed) return;
    const references = items.flatMap(item => {
      const ref = fileCard(item) ? referenceFor(item) : undefined;
      return ref && ref.namespace === source.namespace ? [ref] : [];
    });
    if (!references.length) return;
    const entry = board.book.past.at(-1);
    source.removed(references, () => {
      if (board.readOnly || board.lifetime.signal.aborted || !entry || board.book.past.at(-1) !== entry) return false;
      board.history();
      return true;
    });
  }

  /** @param task - Host work started by the user. @returns Completion, with failures reported once. */
  async perform(task: (signal: AbortSignal) => Promise<void> | undefined): Promise<void> {
    const { board } = this;
    board.closePanel();
    const { signal } = this.begin();
    try {
      await task(signal);
    } catch {
      if (!signal.aborted) board.warn(board.t("操作没有完成，请重试", "The action did not finish. Try again."));
    }
  }

  /** @returns A lease tied to this exact visit, even if undo later restores the same page. */
  private begin(): AbortController {
    this.request?.abort();
    this.opening = undefined;
    return (this.request = new AbortController());
  }

  /** @param value - Host reference. @returns A card at the origin. Rejects a locator of another service. */
  private card(value: unknown): Item {
    const reference = readReference(value);
    if (!reference || reference.namespace !== this.source?.namespace) throw new Error("Invalid file reference");
    return {
      ...createItem("rectangle", { x: 0, y: 0 }),
      width: cardWidth,
      height: cardHeight,
      customData: { quirekitKind: "file", reference: { ...reference } }
    };
  }

  /** @param columns - Host order. @param target - Center chosen by the user, or undefined to place them beside existing content. */
  private place(columns: readonly (readonly WhiteboardFileReference[])[], target: Point | undefined): void {
    const { board } = this;
    const groups = columns.filter(column => column.length).map(column => column.map(ref => this.card(ref)));
    const cards = groups.flat();
    if (!cards.length) return;
    if (cards.length > maximumCards) throw new Error("Too many files");
    const across = cardWidth + 128, down = cardHeight + 40;
    const width = groups.length * across - 128;
    const height = Math.max(...groups.map(column => column.length)) * down - 40;
    const content = area(board.scene.elements);
    const beside = !target && content.width > 0;
    const left = beside ? content.x + content.width + 96 : (target ?? board.at).x - width / 2;
    const middle = beside ? Math.max(content.y + height / 2, content.y + content.height / 2) : (target ?? board.at).y;
    groups.forEach((column, i) =>
      column.forEach((card, j) => {
        card.x = left + i * across;
        card.y = middle - (column.length * down - 40) / 2 + j * down;
      })
    );
    board.choose("selection");
    // Several new cards selected at once would hide their content under the selection color.
    board.commit(updateScene(board.scene, cards), cards.length > 1 ? [] : cards.map(card => card.id));
    if (!target) board.fit();
  }

  /** @param target - Optional position chosen from the canvas menu. @returns Completion of the host picker without retaining its payload. */
  async pick(target?: Point): Promise<void> {
    const { board, source } = this;
    if (!source?.pick || board.readOnly || board.dragging || board.composing || board.lifetime.signal.aborted) return;
    board.closePanel();
    board.editing?.blur();
    const page = board.book.current;
    const { signal } = this.begin();
    try {
      const choice = await source.pick(signal);
      if (signal.aborted || !choice || board.readOnly || board.dragging || board.editing || page !== board.book.current) return;
      if (choice.kind === "references") return this.place(choice.columns, target);
      const anchor = target ?? board.at;
      if (choice.kind === "snapshot") return await insertImage(board, choice.file, anchor, signal);
      const card = { ...this.card(choice.reference), x: anchor.x - cardWidth / 2, y: anchor.y - cardHeight / 2 };
      board.choose("selection");
      board.commit(updateScene(board.scene, [card]), [card.id]);
      if (!source.resolveVisible && board.scene.elements.some(e => e.id === card.id)) this.inspect(card);
    } catch {
      if (!signal.aborted) board.warn(board.t("无法添加文件，请重新选择", "Could not add the file. Choose again."));
    }
  }

  /** @param item - Card confirmed by a double click, double tap or Enter. @returns Completion of the visit to the original. */
  async open(item: Item): Promise<void> {
    const { board, source, views } = this;
    const ref = referenceFor(item);
    if (!ref || !this.available(item) || this.opening === item.id || board.lifetime.signal.aborted) return;
    if (!source?.open) return this.inspect(item);
    board.closePanel();
    const { signal } = this.begin();
    this.opening = item.id;
    try {
      let view = views.of(item);
      if (view?.resolution.status !== "ready") {
        view = await views.read(ref, signal);
        if (!view || signal.aborted) return;
        views.put(ref, view, true);
        board.draw();
      }
      if (view.resolution.status !== "ready" || !view.resolution.canOpen) return this.inspect(item);
      const result = await source.open(ref, view.resolution.revision, signal);
      if (signal.aborted) return;
      if (result === "denied" || result === "missing") {
        views.put(ref, { resolution: { status: result } }, true);
        board.draw();
      } else views.refresh([ref.fileId]);
    } catch {
      if (!signal.aborted) board.warn(board.t("无法打开文件，请重试", "Could not open the file. Try again."));
    } finally {
      if (!signal.aborted) this.opening = undefined;
    }
  }

  /** @param item - Stable placement in the current page. */
  inspect(item: Item): void {
    const { board, source, views } = this;
    const found = locate(item);
    if (!found || !source || !this.available(item) || board.lifetime.signal.aborted) return;
    const ref = found.reference;
    const pane = panel(board, "file-info", board.t("文件引用", "File reference"));
    const content = node(board, "div", "qk-board-file-body");
    content.setAttribute("aria-live", "polite");
    pane.append(content);
    pane.dataset.file = item.id;
    pane.dataset.locator = found.key;
    const request = this.begin();
    const { signal } = request;
    pane.addEventListener("close", () => request.abort(), { once: true });
    const valid = () => !signal.aborted && board.panel === pane;
    /** @param action - User-chosen action. @returns Completion of the host interaction and fresh authorization. */
    const run = async (action: "resolve" | "open" | "edit"): Promise<void> => {
      if (!valid()) return;
      const prior = views.of(item)?.resolution;
      let refused: "denied" | "missing" | undefined;
      content.textContent = board.t("正在读取文件…", "Loading file…");
      try {
        if (action !== "resolve") {
          if (prior?.status !== "ready") return;
          const result =
            action === "edit"
              ? !board.readOnly && !ref.version && prior.canEdit && (await source.edit?.(ref, prior.revision, signal))
              : prior.canOpen && (await source.open?.(ref, prior.revision, signal));
          if (!valid()) return;
          if (result === "denied" || result === "missing") refused = result;
          else if (result === "conflict") board.warn(board.t("原件已更新，本次修改未保存", "The original changed. Your edit was not saved."));
        }
      } catch {
        // The reading below reports the current state of the original.
      }
      const view = refused ? { resolution: { status: refused } } : await views.read(ref, signal);
      if (!view || !valid()) return;
      views.put(ref, view, true);
      board.draw();
      fileDetails(board, content, ref, source, view.resolution, run);
    };
    void run("resolve");
  }
}
