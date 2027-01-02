import { loadSettings } from "./model/pen";
import { boardWarning } from "./ui/dom";
import {overviewMap} from "./ui/navigation/map";
import { resolveKit } from "./extensions/preset";
import type { CommandPort } from "@quirekit/whiteboard-core";
import { resizeLayer } from "./input/pointer/resize";
import { RelationLayer } from "./files/relations/layer";
import { FileSession } from "./files/session";
import { PageBook } from "./pages/book";
import { readWhiteboardDocument, WhiteboardError } from "@quirekit/whiteboard";
import { createItem } from "./model/objects";
import type { SelectionLoop } from "./input/types";
import { area, scenePoint, zoomAt } from "./model/geometry";
import { expand, validated } from "./model/scene";
import { transitionPage } from "./pages/navigation";
import { fitCamera } from "./model/viewport";
import type { ArrowStyle, Box, Camera, Item, Point, Scene, Tool } from "./model/types";
import type { WhiteboardEditorOptions } from "./types";
import { whiteboardPdfSize } from "@quirekit/whiteboard";
import { schedulePresentation } from "./render/schedule";
import { imagesFor } from "./render/snapshot";

/** An isolated session owns stable content, transient input and the viewport. */
export class Board {
  readonly owner: Document;
  readonly root: HTMLDivElement;
  readonly handles: HTMLDivElement;
  readonly canvas: HTMLCanvasElement;
  readonly lifetime = new AbortController();
  readonly book: PageBook;
  room: import("./extensions/types").Room | undefined;
  readonly services: import("./extensions/types").WorkspaceServices;
  readonly sources: FileSession;
  readonly relations: RelationLayer;
  erasing: ReadonlySet<string> | undefined;
  readonly map: ReturnType<typeof overviewMap>;
  tableMenu?: (text: string, rows: number, plain: () => void) => void;
  showLibrary?:()=>void;
  createAsset?: () => void;
  /** Natural size of the current floating action bar, observed outside the paint loop. */
  actionSize = { width: 0, height: 0 };
  /** Header exclusion zones in board CSS pixels, shared by tool presets and the selection inspector. */
  headerSpace = { left: 118, right: 328 };
  private cached?:{source:Scene;ids:Set<string>;items:Item[]};
  selected = new Set<string>();
  readonly selectionListeners = new Set<() => void>();
  readonly viewListeners = new Set<(view: import("./types").WhiteboardView) => void>();
  /** @param ids - Expanded membership, replaced atomically at selection and page boundaries. */
  publishSelection(ids: Set<string>): void {
    if (this.loop && (ids.size !== this.selected.size || [...ids].some(id => !this.selected.has(id)))) this.loop = undefined;
    this.selected = ids;
    if (this.loop) this.loop.anchor = area(this.selection);
    if(this.registry.listens("selectionUpdate"))
      this.registry.emit("selectionUpdate",{pageId:this.book.current.id,ids:[...ids]});
    for (const notify of this.selectionListeners) notify();
  }
  /** @returns Active drawing surface. */
  get scene(): Scene {
    return this.book.current.scene;
  }
  /** One verified passage, in scene units. Only the screen overlay consumes this. */
  comparison?: { scene: Scene; box: Box } | undefined;
  preview?: Scene | undefined;
  previewCopies: Set<string> | undefined;
  pixelErase: Point[] | undefined;
  images = new Map<string, HTMLImageElement>();
  camera: Camera = { x: 0, y: 0, k: 1 };
  tool: Tool = "selection";
  pathFinished = 0;
  pendingPath: {item:Item;points:Point[];hover?:Point} | undefined;
  arrowStyle: ArrowStyle = "straight";
  marquee: Box | undefined;
  lasso: Point[] | undefined;
  loop: SelectionLoop | undefined;
  guides: [Point,Point][] = [];
  snap: "off" | "grid" | "objects" = "off";
  innerGroup: string | undefined;
  composing = false;
  dragging = false;
  readOnly: boolean;
  dark: boolean;
  english: boolean;
  origins: readonly string[] | undefined;
  selectionMenu?: (client: Point) => void;
  dismissPageDialog: (() => void) | undefined;
  dismissContext: (() => void) | undefined;
  panel: HTMLElement | undefined;
  inspectSource: ((id: string) => boolean) | undefined;
  emptyLabel: Item | undefined;
  editing: HTMLTextAreaElement | undefined;
  /** Only the host may move the camera on a fixed writing surface. */
  readonly fixedViewport: boolean;
  readonly registry: ReturnType<typeof resolveKit>["registry"];
  readonly palette: ReturnType<typeof resolveKit>["palette"];
  readonly inks: ReturnType<typeof resolveKit>["inks"];
  port!: CommandPort;
  adapters!: ReturnType<typeof import('./extensions/tasks').bindTasks>;
  brush: string;
  private sequence = 0;
  /** @returns The current local brush settings, including a safe read-only fallback. */
  get nib(){ return this.inks.get(this.brush) ?? {width:3,color:"#263750"}; }
  /** Publish a lazy snapshot only after a successful change. */
  changed():void {
    const page=this.book.current;
    this.sequence++;
    if(this.registry.listens("transaction"))this.registry.emit("transaction",{
      sequence:this.sequence, pageId:page.id, read:()=>structuredClone(page.scene)
    });
    this.options.onChange?.();
  }
  readonly pen: import("./model/types").PenSettings;
  penDetected = false;
  readonly defaults = new Map<string,Partial<Item>>();
  preset: Item | undefined;
  styleSample: Partial<Item> | undefined;
  styleVersion = 0;
  ink = "#263750";
  lineWidth = 3;
  noteStyle: "tape" | "plain" | "window" = "tape";
  refresh = () => {};
  render = () => {};
  cancel = () => {};
  refreshZoom = () => {};
  private readonly presentation = schedulePresentation(this);
  readonly draw = this.presentation.draw;
  readonly state = this.presentation.state;
  private readonly warning = boardWarning(this);
  readonly warn = this.warning.show;
  readonly clearWarning = this.warning.clear;

  /** @param options - Initial source and host. */
  constructor(readonly options: WhiteboardEditorOptions) {
    this.sources = new FileSession(this);
    this.owner = options.container.ownerDocument;
    this.pen = loadSettings(this.win);
    this.root = this.owner.createElement("div");
    this.map=overviewMap(this);
    this.root.className = "qk-board";
    this.root.tabIndex = 0;
    this.canvas = this.owner.createElement("canvas");
    this.canvas.className = "qk-board-canvas";
    this.handles = resizeLayer(this.owner);
    this.root.append(this.canvas, this.handles);
    this.relations = new RelationLayer(this);
    // A library page has already passed its own byte budget. The transient file wrapper is not persisted.
    const scene = options.bookPage ? options.document.scene : readWhiteboardDocument(options.document).scene;
    this.book = new PageBook(validated(scene), options.bookPage);
    this.readOnly = !!options.readOnly;
    this.dark = options.theme === "dark";
    this.english = !!options.locale?.startsWith("en");
    this.origins = options.embedOrigins;
    const { registry, palette, inks, fixedViewport, services } = resolveKit(options.extensions);
    this.fixedViewport = fixedViewport;
    this.registry=registry;
    this.services=services;
    this.palette=palette;
    this.inks=inks;
    this.brush=inks.keys().next().value??"pen";
    if(!registry.names.has("grid"))this.canvas.style.backgroundImage="none";
    this.lifetime.signal.addEventListener("abort",()=>registry.destroy(),{once:true});
    this.loadImages();
  }

  /** @returns Owner browser window. */
  get win() {
    return this.owner.defaultView!;
  }
  /** @returns Current local center. */
  get midpoint(): Point {
    return { x: this.root.clientWidth / 2, y: this.root.clientHeight / 2 };
  }
  /** @returns Scene center visible to this workspace. */
  get at(): Point {
    return scenePoint(this.camera, this.midpoint);
  }
  /** @returns Current page and visible center, including while the page is fitted. */
  get view(): import("./types").WhiteboardView {
    return { pageId: this.book.current.id, point: this.at, k: this.camera.k, fitted: !!this.camera.fitted };
  }
  /** @returns Stable selected objects in paint order. */
  get selection(): Item[] {
    if(!this.selected.size)return [];
    if(this.cached?.source!==this.scene||this.cached.ids!==this.selected){
      this.cached={source:this.scene,ids:this.selected,items:this.scene.elements.filter(e=>!e.isDeleted && this.selected.has(e.id))};
    }
    return this.cached.items;
  }
  /** @param zh - Chinese. @param en - English. @returns Active interface string. */
  t(zh: string, en: string): string {
    return this.english ? en : zh;
  }
  /** Refresh the file map only when the asset inventory changes. */
  loadImages(): void {
    this.images = imagesFor(this.owner, this.scene);
    for (const image of this.images.values()) image.onload = () => {
      this.map.invalidate();
      this.draw();
    };
  }
  /** Release observation, pending render and user-owned input. */
  dispose(): void {
    if (this.lifetime.signal.aborted) return;
    if(this.dragging)this.cancel();
    this.closePanel();
    this.lifetime.abort();
    this.selectionListeners.clear();
    this.viewListeners.clear();
    this.sources.clear();
    this.clearWarning();
    this.root.remove();
    this.book.past.length = this.book.future.length = 0;
  }
  /** @param ids - Direct selection. */
  select(ids: Iterable<string>): void {
    this.dismissContext?.();
    const direct=new Set(ids);
    if (!direct.size) this.innerGroup=undefined;
    const next = expand(this.scene.elements, direct, this.innerGroup);
    if (this.camera.preferredZoom && (next.size !== this.selected.size || [...next].some(id => !this.selected.has(id))))
      delete this.camera.preferredZoom;
    this.publishSelection(next);
    this.refresh();
    this.draw();
  }
  /** @param tool - Active command. */
  choose(tool: Tool): void {
    if (tool!=="selection" && tool!=="hand" && !this.registry.addTools.has(tool))return;
    if (this.tool !== tool) this.cancel();
    this.closePanel();
    this.tool = this.readOnly ? "hand" : tool;
    this.loop = undefined;
    this.preset = ["rectangle","diamond","ellipse","line","text"].includes(this.tool) ? createItem(this.tool,this.at) : undefined;
    if (this.tool !== "selection" && this.tool !== "multi") {
      delete this.camera.preferredZoom;
      if (this.selected.size) this.publishSelection(new Set());
    }
    this.root.toggleAttribute("data-readonly", this.readOnly);
    this.state();
    this.root.focus({ preventScroll: true });
  }
  /** Dismiss only this instance's local panel. */
  closePanel(): void {
    this.dismissContext?.();
    this.dismissPageDialog?.();
    this.panel?.dispatchEvent(new Event("close"));
    this.panel?.remove();
    this.panel = undefined;
    delete this.root.dataset.panel;
  }
  /** @param next - Immutable source. @param ids - Direct selection after the operation. @param drawing - Optional creation tool. */
  commit(next: Scene, ids: Iterable<string> = this.selected, drawing?: Tool): void {
    if (this.readOnly || this.lifetime.signal.aborted || this.scene === next) return;
    const before=this.book.state;
    const reload = this.scene.files !== next.files;
    try {
      this.book.edit(next, drawing);
    } catch {
      this.warn(this.t("白板最多支持 10,000 个元素和 16 MB 数据", "A board can hold up to 10,000 items and 16 MB."));
      return;
    }
    this.dismissPageDialog?.();
    this.camera.fitted = false;
    this.sources.prune();
    this.room?.publish(before);
    if (reload) this.loadImages();
    this.preview = undefined;
    this.select(ids);
    this.changed();
  }
  /** @param next - Scene containing translated copies. @param ids - Corresponding new object identities. */
  commitCopies(next: Scene, ids: Iterable<string>): void {
    const loop = this.loop;
    this.commit(next, ids);
    if (loop && this.scene === next && this.tool === "lasso" && this.selected.size)
      this.loop = { ...loop, anchor: area(this.selection) };
  }
  /** @param action - Synchronous page mutation or navigation. @param browse - Allow browsing while locked. */
  transition(action: () => void, browse = false): void {
    transitionPage(this, action, browse);
  }
  /** @param redo - Choose the forward stack. */
  history(redo = false): void {
    const entry = !redo && this.tool === "selection" ? this.book.past.at(-1) : undefined;
    this.transition(() => this.book.history(redo));
    if (entry?.drawing && this.book.future.at(-1) === entry) this.choose(entry.drawing);
  }
  /** @param factor - Relative zoom. @param at - Local anchor. */
  zoom(factor: number, at = this.midpoint): void {
    if (this.dragging || !Number.isFinite(factor) || factor <= 0) return;
    this.camera = zoomAt(this.camera, at, factor);
    this.state();
  }
  /** @param items - Objects to reveal. */
  fit(items = this.scene.elements): void {
    if (this.dragging) return;
    const whole = items === this.scene.elements;
    const frame = whole && this.book.state.pdf?.pages[this.book.state.active];
    this.camera = fitCamera(items, this.midpoint, whole, frame ? {x:0,y:0,...whiteboardPdfSize(frame)} : undefined);
    this.state();
  }
  /** @param flush - Commit the active text operation. @returns A detached scene, with no transient UI. */
  capture(flush: boolean): Scene | null {
    if (this.composing || this.dragging) {
      if (flush) throw new WhiteboardError("composing", "请先完成当前输入");
      return null;
    }
    if (flush) this.editing?.blur();
    return validated(structuredClone(this.book.source(this.preview)));
  }
}
