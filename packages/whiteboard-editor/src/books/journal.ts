import type { WhiteboardLibrary, WhiteboardBookEntry } from "@quirekit/whiteboard";
import type { WhiteboardEditor } from "../board/types";
import { guardWhiteboardLeave } from "../runtime/leave";
import type { FileStatus } from "./types";

/** One pending draft at a time. A receipt acknowledges only the captured generation. */
export class PageJournal {
  private edited = 0;
  private stored = 0;
  private closed = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private active: Promise<void> | undefined;
  private release: (() => void) | undefined;
  private flushing = false;
  private runtime: WhiteboardEditor | undefined;

  /** @param library - Scoped storage. @param entry - Starting edition.
   * @param id - Immutable page identity. @param owner - Browser guarding accidental navigation.
   * @param notify - Current status and revision. */
  constructor(
    private library: WhiteboardLibrary,
    public entry: WhiteboardBookEntry,
    private id: string,
    private owner: Window,
    private notify: (s: FileStatus, entry: WhiteboardBookEntry, reason?: unknown) => void
  ) {}

  /** @param editor - Newly mounted page. */
  ready(editor: WhiteboardEditor): void {
    this.runtime = editor;
  }
  /** @returns Current workspace, or a failure while it mounts. */
  live(): WhiteboardEditor {
    if (!this.runtime || this.closed) throw new Error("editing");
    return this.runtime;
  }
  /** Mark a committed gesture without serializing the drawing on the pointer path. */
  change(): void {
    if (this.closed) return;
    this.edited++;
    this.release ??= guardWhiteboardLeave(this.owner);
    this.notify("pending", this.entry);
    this.schedule();
  }
  private schedule(): void {
    if (this.closed || this.flushing || this.timer !== undefined || this.active || this.edited === this.stored) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.active = this.checkpoint()
        .catch((e) => {
          if (!this.closed) this.notify("failed", this.entry, e);
        })
        .finally(() => {
          this.active = undefined;
        });
    }, 450);
  }
  /** @returns One passive capture. Defer live pen and composition input without changing focus. */
  private async checkpoint(): Promise<void> {
    const scene = this.live().captureDraft();
    if (!scene) {
      this.active = undefined;
      this.schedule();
      return;
    }
    const ticket = this.edited;
    this.notify("saving", this.entry);
    this.entry = await this.library.save(this.entry, { page: { id: this.id, scene } }, true);
    this.stored = ticket;
    if (this.closed) return;
    this.active = undefined;
    this.notify(this.edited === ticket ? "drafted" : "pending", this.entry);
    this.schedule();
  }
  /** @param leaving - Reject a transition when the current draft is superseded.
   * @returns Verified page revision, refusing a transition if new ink arrived while waiting. */
  async save(leaving = true): Promise<WhiteboardBookEntry> {
    this.flushing = true;
    clearTimeout(this.timer);
    this.timer = undefined;
    try {
      await this.active;
      if (this.closed) throw new Error("editing");
      const editor = this.runtime;
      if (!editor && !this.edited) return this.entry;
      const page = this.live().getPage();
      if (page.id !== this.id) throw new Error("editing");
      const ticket = this.edited;
      if (!ticket) return this.entry;
      this.notify("saving", this.entry);
      if (ticket !== this.stored) {
        this.entry = await this.library.save(this.entry, { page: { id: this.id, scene: page.scene } }, this.entry.draft);
        this.stored = ticket;
      }
      if (this.entry.draft) this.entry = await this.library.confirmPage(this.entry, this.id);
      if (this.edited !== ticket) {
        if (leaving) throw new Error("editing");
        this.notify("pending", this.entry);
        return this.entry;
      }
      this.edited = this.stored = 0;
      this.release?.();
      this.release = undefined;
      this.notify("saved", this.entry);
      return this.entry;
    } catch (e) {
      if (!this.closed) this.notify("failed", this.entry, e);
      throw e;
    } finally {
      this.flushing = false;
      this.schedule();
    }
  }
  /** Release work owned by this single mount. */
  close(): void {
    this.closed = true;
    clearTimeout(this.timer);
    this.release?.();
  }
}
