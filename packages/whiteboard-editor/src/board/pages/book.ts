import { bookBytes } from "./size";
import { withRecords } from "../workshop/records";
import { v4 as uuid } from "uuid";
import {
  createWhiteboardDocument,
  readWhiteboardScene,
  joinWhiteboardPages,
  whiteboardMaximumBytes,
  whiteboardPageLimit,
  whiteboardPages,
  WhiteboardError
} from "@quirekit/whiteboard";
import type { Scene, Tool, ViewAnchor } from "../model/types";
import type { Page, PageAction, PageEntry, PageState } from "./types";

/** @param scene - Validated portable source. @returns Session state with the cover selected. */
function open(scene: Scene): PageState {
  return { pdf: scene.quirekitPages?.pdf, pages: whiteboardPages(scene) as readonly Page[], active: 0 };
}

/** Retain immutable page snapshots. Browsing never creates or changes a history entry. */
export class PageBook {
  state: PageState;
  readonly past: PageEntry[] = [];
  readonly future: PageEntry[] = [];
  readonly cameras = new Map<string, ViewAnchor>();

  /** @param scene - Validated document. @param external - File-owned page identity. */
  constructor(scene: Scene, private readonly external?: Pick<Page, "id" | "title">) {
    if (external && scene.quirekitPages) throw new WhiteboardError("boardReadonly", "分页编辑器只接受单页");
    this.state = external ? { active: 0, pages: [{ id: external.id, title: external.title, scene }] } : open(scene);
  }
  /** @returns The only scene that accepts drawing commands. */
  get current(): Page {
    return this.state.pages[this.state.active]!;
  }
  /** @param preview - Optional pending text. @returns Portable document, without any camera or cursor state. */
  source(preview?: Scene): Scene {
    const { pages, active } = this.state;
    if (this.external) return preview ?? this.current.scene;
    const { pdf } = this.state;
    const current = preview ? pages.map((p, i) => (i === active ? { ...p, scene: preview } : p)) : pages;
    const result = joinWhiteboardPages(current, !!pdf) as Scene;
    return pdf ? { ...result, quirekitPages: { ...result.quirekitPages!, pdf } } : result;
  }
  /** @param after - Prospective state subject to the shared document budget. */
  private check(after: PageState): void {
    if (this.external && (after.pages.length !== 1 || after.pages[0]?.id !== this.external.id ||
        after.pages[0]?.title !== this.external.title || after.pages[0]?.scene.quirekitPages))
      throw new WhiteboardError("boardReadonly", "请从本机文件管理页面");
    if (after.pages.reduce((n, p) => n + p.scene.elements.length, 0) > 10000)
      throw new WhiteboardError("elementLimit", "白板最多支持 10,000 个元素");
    if (bookBytes(after, !!this.external) > whiteboardMaximumBytes)
      throw new WhiteboardError("tooLarge", "白板超过 16 MB");
  }
  /** @param scene - Prospective replacement of the active page. @returns Candidate without touching either history stack. */
  private candidate(scene: Scene): PageState {
    const { pages, active } = this.state;
    return { ...this.state, pages: pages.map((page, i) => (active === i ? { ...page, scene } : page)), active };
  }
  /** @param scene - Preview the same checks as an actual edit. */
  checkEdit(scene: Scene): void {
    this.check(this.candidate(scene));
  }
  /** @param after - One completed change. @param drawing - Tool that created an object. */
  private record(after: PageState, drawing?: Tool): void {
    this.check(after);
    this.past.push({ before: this.state, after, drawing });
    if (this.past.length > 80) this.past.shift();
    this.future.length = 0;
    this.state = after;
  }
  /** @param scene - Complete replacement, including page order. */
  replace(scene: Scene): void {
    if (this.external) throw new WhiteboardError("boardReadonly", "请从本机文件导入整册");
    this.record(open(scene));
    this.cameras.clear();
  }
  /**
   * @param scene - Validated file whose pages are copied together into this board.
   */
  append(scene: Scene): void {
    if (this.state.pdf || scene.quirekitPages?.pdf) throw new WhiteboardError("pdf", "请单独打开 PDF 白板");
    const { pages } = this.state;
    // Page IDs own cameras and external note lookups. Object IDs are local to
    // each page and must survive intact for connectors and linked handwriting.
    const incoming = open(scene).pages.map(page => ({ ...page, id: uuid() }));
    const after = { pages: [...pages, ...incoming], active: pages.length };
    // Check the final nesting depth as a former cover becomes a child scene.
    readWhiteboardScene(joinWhiteboardPages(after.pages));
    this.record(after);
  }
  /** @param scene - Independent new artwork. @param title - Proposed name. */
  insert(scene: Scene, title: string): void {
    if (this.state.pdf || this.state.pages.length >= whiteboardPageLimit) return;
    const pages = this.state.pages.slice(),
      active = this.state.active + 1;
    pages.splice(active, 0, { id: uuid(), title: title.trim().slice(0, 80), scene });
    this.record({ pages, active });
  }
  /** @param scene - Active page after a single gesture. @param drawing - Optional creation tool. */
  edit(scene: Scene, drawing?: Tool): void {
    this.record(this.candidate(scene), drawing);
  }
  /** @param active - Existing zero-based position. */
  go(active: number): void {
    if (this.state.pages[active] && this.state.active !== active) this.state = { ...this.state, active };
  }
  /** @param from - Current index. @param to - Destination in the final order. */
  move(from: number, to: number): void {
    const pages = this.state.pages.slice();
    if (this.state.pdf || !pages[from] || !pages[to] || from === to) return;
    const moved = pages.splice(from, 1)[0]!;
    pages.splice(to, 0, moved);
    this.record({ pages, active: pages.indexOf(this.current) });
  }
  /** @param action - Structural operation. @param title - Optional user or copy title. */
  change(action: PageAction, title = ""): void {
    if (this.state.pdf && action !== "rename") return;
    const pages = this.state.pages.slice(),
      page = this.current;
    let { active } = this.state;
    title = title.trim().slice(0, 80);
    if (action === "add" || action === "duplicate") {
      if (pages.length >= whiteboardPageLimit) return;
      const id = uuid();
      const scene = action === "add" ? (createWhiteboardDocument(id).scene as Scene) : structuredClone(withRecords(page.scene, {}));
      pages.splice(++active, 0, { id, title, scene });
    } else if (action === "rename") {
      if (page.title === title) return;
      pages[active] = { ...page, title };
    } else if (action === "remove") {
      if (pages.length === 1) return;
      pages.splice(active, 1);
      active = Math.min(active, pages.length - 1);
    } else {
      return this.move(active, active + (action === "left" ? -1 : 1));
    }
    this.record({ ...this.state,pages, active });
  }
  /** @param redo - Whether to replay the exact post-edit state. */
  history(redo: boolean): void {
    const entry = (redo ? this.future : this.past).pop();
    if (!entry) return;
    (redo ? this.past : this.future).push(entry);
    this.state = redo ? entry.after : entry.before;
  }
}
