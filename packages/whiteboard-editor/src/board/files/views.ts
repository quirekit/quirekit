import { boxOf, intersects, scenePoint } from "../model/geometry";
import type { Item } from "../model/types";
import type { Board } from "../session";
import { locate } from "./reference";
import { readThumbnail } from "./thumbnail";
import type { WhiteboardFileReference, WhiteboardFileResolution, WhiteboardFileSource } from "./types";

/** Authorized content of one locator, shared by all its cards. */
export interface FileView {
  /** Host decision without its original image. */ readonly resolution: WhiteboardFileResolution;
  /** Bounded bitmap owned by this entry. */ readonly image?: ImageBitmap | undefined;
  /** The original changed. Keep showing this entry until the next reading arrives. */ stale?: boolean;
}

const parallel = 4, pause = 150;

/** @param ref - Requested location. @param next - Untrusted host result. @returns Only the fields the board displays. */
function accept(ref: WhiteboardFileReference, next: WhiteboardFileResolution): WhiteboardFileResolution {
  if (next.status !== "ready") return { status: next.status === "missing" || next.status === "denied" ? next.status : "unavailable" };
  const { revision, badge } = next;
  if (typeof revision !== "string" || !revision.trim() || revision.length > 192 || (ref.version && ref.version !== revision))
    throw new Error("Version");
  return {
    status: "ready",
    title: next.title.slice(0, 160),
    revision,
    canOpen: next.canOpen === true,
    canEdit: next.canEdit === true,
    ...(next.summary ? { summary: next.summary.slice(0, 1200) } : {}),
    ...(badge?.label
      ? { badge: { label: badge.label.slice(0, 40), tone: badge.tone === "warning" || badge.tone === "danger" ? badge.tone : "neutral" } }
      : {})
  };
}

/** Session-only file content. Nothing here reaches the scene, history or an export. */
export class FileViews {
  source: WhiteboardFileSource | null | undefined;
  private readonly entries = new Map<string, FileView>();
  private readonly reads = new Map<string, AbortController>();
  private readonly pages = new WeakMap<readonly Item[], Set<string>>();
  private timer = 0;

  /** @param board - Mount owner. */
  constructor(private readonly board: Board) {
    this.source = board.options.fileSource;
  }

  /** @param item - Any placement. @returns Content authorized for its exact locator. */
  of(item: Item): FileView | undefined {
    const found = this.entries.size ? locate(item) : undefined;
    return found && this.entries.get(found.key);
  }

  /** @param item - Any placement. @returns Whether its first automatic reading has not finished. */
  pending(item: Item): boolean {
    const found = this.source?.resolveVisible && this.source.resolve ? locate(item) : undefined;
    return !!found && found.reference.namespace === this.source!.namespace && !this.entries.has(found.key);
  }

  /** Stop automatic readings without dropping what is already authorized. */
  private stop(): void {
    this.board.win?.clearTimeout(this.timer);
    this.timer = 0;
    for (const request of this.reads.values()) request.abort();
    this.reads.clear();
  }

  /** Drop all content and requests on a permission change. */
  clear(): void {
    this.stop();
    for (const key of [...this.entries.keys()]) this.remove(key);
  }

  /** Leave a page. Content read automatically stays authorized for the same source. */
  leave(): void {
    if (this.source?.resolveVisible) this.stop();
    else this.clear();
  }

  /** @param key - Locator identity. */
  private remove(key: string): void {
    this.entries.get(key)?.image?.close();
    this.entries.delete(key);
  }

  /** Release content whose last card was removed from every page. */
  prune(): void {
    if (!this.entries.size) return;
    const live = new Set<string>();
    for (const { scene } of this.board.book.state.pages) {
      let keys = this.pages.get(scene.elements);
      if (!keys) {
        keys = new Set();
        for (const item of scene.elements) {
          const found = item.isDeleted ? undefined : locate(item);
          if (found) keys.add(found.key);
        }
        this.pages.set(scene.elements, keys);
      }
      for (const key of keys) live.add(key);
    }
    for (const key of [...this.entries.keys()]) if (!live.has(key)) this.remove(key);
  }

  /**
   * @param ref - Resolved location.
   * @param view - Latest host decision.
   * @param chosen - Whether a user action asked for it, making its revision authoritative for the whole file.
   */
  put(ref: WhiteboardFileReference, view: FileView, chosen: boolean): void {
    const key = JSON.stringify([ref.namespace, ref.fileId, ref.range, ref.version]);
    const { resolution } = view;
    // Never carry a preview to another range. A revoked original also invalidates its pinned views.
    for (const [other, entry] of [...this.entries]) {
      if (other === key || entry.resolution.status !== "ready") continue;
      const [namespace, fileId, , version] = JSON.parse(other) as (string | null)[];
      if (namespace !== ref.namespace || fileId !== ref.fileId) continue;
      if (resolution.status === "denied" || resolution.status === "missing") this.remove(other);
      else if (chosen && resolution.status === "ready" && !ref.version && !version && entry.resolution.revision !== resolution.revision) {
        if (this.source?.resolveVisible) entry.stale = true;
        else this.remove(other);
      }
    }
    this.remove(key);
    this.entries.set(key, view);
  }

  /** @param ref - Validated location. @param signal - Request lifetime. @returns Accepted content, or undefined after cancellation. */
  async read(ref: WhiteboardFileReference, signal: AbortSignal): Promise<FileView | undefined> {
    try {
      const next = await this.source!.resolve!(ref, signal);
      if (signal.aborted) return;
      const resolution = accept(ref, next);
      const image = next.status === "ready" && next.thumbnail ? await readThumbnail(this.board.win, next.thumbnail) : undefined;
      if (!signal.aborted) return { resolution, image };
      image?.close();
    } catch {
      // Host diagnostics may contain signed locations. The UI exposes only the capability state.
      if (!signal.aborted) return { resolution: { status: "unavailable" } };
    }
  }

  /** @param ids - Changed originals, or every loaded file when omitted. */
  refresh(ids?: readonly string[]): void {
    const changed = ids && new Set(ids);
    for (const [key, entry] of this.entries) {
      if (changed && !changed.has((JSON.parse(key) as string[])[1]!)) continue;
      entry.stale = true;
      // A reading already under way may have started before the change.
      this.reads.get(key)?.abort();
      this.reads.delete(key);
    }
    this.settle();
  }

  /** Wait for the view to rest, then read what it shows. */
  settle(): void {
    const { source, board } = this;
    if (!source?.resolve || board.lifetime.signal.aborted) return;
    if (!source.resolveVisible && ![...this.entries.values()].some(entry => entry.stale)) return;
    board.win.clearTimeout(this.timer);
    this.timer = board.win.setTimeout(() => this.scan(), pause);
  }

  /** Read the missing or changed cards in view and cancel those that left it. */
  private scan(): void {
    const { board, source } = this;
    if (board.dragging || board.lifetime.signal.aborted || !source?.resolve) return;
    const { x, y } = scenePoint(board.camera, { x: 0, y: 0 }), { k } = board.camera;
    const viewport = { x, y, width: board.root.clientWidth / k, height: board.root.clientHeight / k };
    const visible = new Map<string, WhiteboardFileReference>();
    for (const item of board.scene.elements) {
      const found = item.isDeleted ? undefined : locate(item);
      if (found && found.reference.namespace === source.namespace && intersects(boxOf(item), viewport)) visible.set(found.key, found.reference);
    }
    for (const [key, request] of this.reads)
      if (!visible.has(key)) {
        request.abort();
        this.reads.delete(key);
      }
    for (const [key, ref] of visible) {
      if (this.reads.size >= parallel) break;
      const entry = this.entries.get(key);
      if (this.reads.has(key) || (entry ? !entry.stale : !source.resolveVisible)) continue;
      const request = new AbortController();
      this.reads.set(key, request);
      void this.read(ref, request.signal).then(view => {
        if (!view || request.signal.aborted) return;
        this.reads.delete(key);
        const old = this.entries.get(key);
        // A connection failure is not a decision about access. Keep the last authorized content.
        if (old?.resolution.status === "ready" && view.resolution.status === "unavailable") delete old.stale;
        else this.put(ref, view, false);
        board.refresh();
        board.draw();
        this.scan();
      });
    }
  }
}
