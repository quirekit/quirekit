import { insertImage } from "../input/actions";
import { createItem } from "../model/objects";
import { updateScene } from "../model/scene";
import type { Item, Point } from "../model/types";
import type { Board } from "../session";
import { node, panel } from "../ui/dom";
import { fileDetails } from "./panel";
import { readReference, referenceFor } from "./reference";
import type { WhiteboardFileReference, WhiteboardFileResolution, WhiteboardFileSource } from "./types";

/** One optional service per workspace. Only the opaque locator crosses the history or export boundary. */
export class FileSession {
  readonly views = new Map<string, WhiteboardFileResolution>();
  source: WhiteboardFileSource | null | undefined;
  private readonly locators = new Map<string, WhiteboardFileReference>();
  private request: AbortController | undefined;

  /** @param board - Mount owner. */
  constructor(private readonly board: Board) {
    this.source = board.options.fileSource;
  }

  /** Abort before releasing any display capabilities on removal, navigation or a permission change. */
  clear(): void {
    this.request?.abort();
    this.request = undefined;
    this.locators.clear();
    this.views.clear();
    if (this.board.root.dataset.panel === "file-info") this.board.closePanel();
  }

  /** Reconcile on edits only while authorized file cards are visible. */
  prune(): void {
    if (!this.locators.size) return;
    const live = new Map(this.board.scene.elements.filter(item => !item.isDeleted).map(item => [item.id, item]));
    for (const [id, ref] of this.locators) {
      const item = live.get(id);
      const next = item && referenceFor(item);
      if (
        next &&
        next.namespace === ref.namespace &&
        next.fileId === ref.fileId &&
        next.range === ref.range &&
        next.version === ref.version
      )
        continue;
      this.views.delete(id);
      this.locators.delete(id);
      if (this.board.panel?.dataset.file === id) this.board.closePanel();
    }
  }

  /** @param ref - Resolved location. @param view - Latest host decision for this original. */
  private invalidateRelated(ref: WhiteboardFileReference, view: WhiteboardFileResolution): void {
    // Never propagate a preview to another range. A revoked original invalidates even its pinned views.
    for (const [id, other] of this.locators) {
      if (other.namespace !== ref.namespace || other.fileId !== ref.fileId) continue;
      const previous = this.views.get(id);
      if (
        view.status !== "ready" ||
        (!ref.version && !other.version && previous?.status === "ready" && previous.revision !== view.revision)
      )
        this.views.delete(id);
    }
  }

  /** @param item - Selected placement. @returns Whether the current service owns the locator and can resolve it. */
  available(item: Item): boolean {
    const ref = referenceFor(item);
    return !!ref && !!this.source?.resolve && this.source.namespace === ref.namespace;
  }

  /** @returns A lease tied to this exact visit, even if undo later restores the same page. */
  private begin(): AbortController {
    this.request?.abort();
    return (this.request = new AbortController());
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
      const anchor = target ?? board.at;
      if (choice.kind === "snapshot") return await insertImage(board, choice.file, anchor, signal);
      const reference = readReference(choice.reference);
      if (!reference || reference.namespace !== source.namespace) throw new Error("Invalid file reference");
      const card = {
        ...createItem("rectangle", anchor),
        x: anchor.x - 136,
        y: anchor.y - 60,
        width: 272,
        height: 120,
        customData: { quirekitKind: "file", reference: { ...reference } }
      };
      board.choose("selection");
      board.commit(updateScene(board.scene, [card]), [card.id]);
      if (board.scene.elements.some(e => e.id === card.id)) this.inspect(card);
    } catch {
      if (!signal.aborted) board.warn(board.t("无法添加文件，请重新选择", "Could not add the file. Choose again."));
    }
  }

  /** @param item - Stable placement in the current page. */
  inspect(item: Item): void {
    const { board, source } = this;
    const ref = referenceFor(item);
    if (!ref || !source?.resolve || source.namespace !== ref.namespace || board.lifetime.signal.aborted) return;
    const pane = panel(board, "file-info", board.t("文件引用", "File reference"));
    const content = node(board, "div", "qk-board-file-body");
    content.setAttribute("aria-live", "polite");
    pane.append(content);
    pane.dataset.file = item.id;
    this.locators.set(item.id, ref);
    const request = this.begin();
    const { signal } = request;
    pane.addEventListener("close", () => request.abort(), { once: true });
    const valid = () => !signal.aborted && board.panel === pane;
    const resolve = source.resolve.bind(source);
    /** @param action - User-chosen action. @returns Completion of the host interaction and fresh authorization. */
    const run = async (action: "resolve" | "open" | "edit"): Promise<void> => {
      if (!valid()) return;
      const prior = this.views.get(item.id);
      let view: WhiteboardFileResolution = { status: "unavailable" };
      content.textContent = board.t("正在读取文件…", "Loading file…");
      this.views.delete(item.id);
      board.draw();
      try {
        let reload = true;
        if (action !== "resolve") {
          if (prior?.status !== "ready") return;
          const result =
            action === "edit"
              ? !board.readOnly && !ref.version && prior.canEdit && (await source.edit?.(ref, prior.revision, signal))
              : prior.canOpen && (await source.open?.(ref, prior.revision, signal));
          if (!valid()) return;
          if (result === "denied" || result === "missing") {
            view = { status: result };
            reload = false;
          } else if (result === "conflict") {
            board.warn(board.t("原件已更新，本次修改未保存", "The original changed. Your edit was not saved."));
          }
        }
        if (reload) {
          const next = await resolve(ref, signal);
          if (!valid()) return;
          if (next.status === "ready") {
            if (
              typeof next.revision !== "string" ||
              !next.revision.trim() ||
              next.revision.length > 192 ||
              (ref.version && ref.version !== next.revision)
            )
              throw new Error("Version");
            view = {
              status: "ready",
              title: next.title.slice(0, 160),
              revision: next.revision,
              canOpen: next.canOpen === true,
              canEdit: next.canEdit === true,
              ...(next.summary ? { summary: next.summary.slice(0, 1200) } : {})
            };
          } else if (next.status === "missing" || next.status === "denied") view = { status: next.status };
        }
      } catch {
        // Host diagnostics may contain signed locations. The UI exposes only the capability state.
      }
      if (!valid()) return;
      this.invalidateRelated(ref, view);
      this.views.set(item.id, view);
      board.draw();
      fileDetails(board, content, ref, source, view, run);
    };
    void run("resolve");
  }
}
