import type { QuireEditor } from "@quirekit/core";
import type { Node } from "@quirekit/pm";
import { parseQuireMediaResourceKey } from "@quirekit/media";
import { createQuireUnavailableImageCommands, renderCanvasDisplayList, type QuireDisplayCommand, type QuireImageCommand } from "@quirekit/renderer";
import type { ClassicEditorMediaServices } from "../types";
import { buildClassicEditorFixedLayoutFrame } from "./frame";
import { resolveClassicEditorFixedLayoutGeometry } from "./geometry";
import { tryCreateClassicEditorDetachedCanvasTextMeasurer } from "./measurement";
import type { ClassicEditorFixedLayoutFrame } from "./types";

/** Inputs of one page picture. */
export interface DrawClassicEditorPageOptions {
  /** Editor whose current document is drawn. */
  readonly editor: QuireEditor;
  /** Media of the same editor instance. */
  readonly media: Pick<ClassicEditorMediaServices, "resolver">;
  /** Zero-based physical page. */
  readonly page: number;
  /** Longest edge of the picture in pixels. */
  readonly maxEdge: number;
  /** Document that creates the canvas and decodes images. */
  readonly ownerDocument: Document;
  /** Cancellation. */
  readonly signal: AbortSignal;
}

/** Time a compiled layout is kept, so looking at several pages in a row compiles the document once. */
const keepMs = 30_000;
const frames = new WeakMap<QuireEditor, { readonly doc: Node; readonly frame: ClassicEditorFixedLayoutFrame }>();

/**
 * Compiles the current document, or reuses the layout compiled a moment ago for the same one.
 * @param editor - Editor.
 * @param ownerDocument - Document that measures text.
 * @returns Physical pages.
 */
function compile(editor: QuireEditor, ownerDocument: Document): ClassicEditorFixedLayoutFrame {
  const { doc } = editor.state;
  const kept = frames.get(editor);
  if (kept?.doc === doc) return kept.frame;
  const textMeasurer = tryCreateClassicEditorDetachedCanvasTextMeasurer(ownerDocument);
  if (textMeasurer === undefined) throw new Error("Drawing a page needs a Canvas 2D context.");
  const entry = { doc, frame: buildClassicEditorFixedLayoutFrame({ editor, geometry: resolveClassicEditorFixedLayoutGeometry(editor, undefined), textMeasurer }) };
  frames.set(editor, entry);
  setTimeout(() => { if (frames.get(editor) === entry) frames.delete(editor); }, keepMs);
  return entry.frame;
}

/** @param commands - Display commands. @returns Every image among them, also inside clips. */
function imagesOf(commands: readonly QuireDisplayCommand[]): QuireImageCommand[] {
  return commands.flatMap(command => command.kind === "clip" ? imagesOf(command.commands) : command.kind === "image" ? [command] : []);
}

/**
 * Gives image commands their decoded pictures; one that cannot be shown becomes the usual placeholder.
 * @param commands - Display commands.
 * @param pictures - Decoded pictures by resource key.
 * @returns Commands ready to paint.
 */
function withPictures(commands: readonly QuireDisplayCommand[], pictures: ReadonlyMap<string, HTMLImageElement>): QuireDisplayCommand[] {
  return commands.map(command => {
    if (command.kind === "clip") return { ...command, commands: withPictures(command.commands, pictures) };
    if (command.kind !== "image" || (command.source !== undefined && command.unavailable === undefined)) return command;
    const picture = command.unavailable === undefined && command.resourceKey !== undefined ? pictures.get(command.resourceKey) : undefined;
    if (picture === undefined) {
      const id = `${command.id}:placeholder`;
      return { id, kind: "clip", rect: command.rect, commands: createQuireUnavailableImageCommands({ id, rect: command.rect }) };
    }
    // Crops address the picture's own pixels, whatever size the document declares.
    const sourceSize = { width: picture.naturalWidth || command.rect.width, height: picture.naturalHeight || command.rect.height };
    const crop = command.sourceCrop;
    return { ...command, source: picture, sourceSize, ...(crop ? { sourceRect: {
      x: sourceSize.width * crop.left, y: sourceSize.height * crop.top,
      width: sourceSize.width * (1 - crop.left - crop.right), height: sourceSize.height * (1 - crop.top - crop.bottom)
    } } : {}) };
  });
}

/**
 * Draws one physical page of the current document without showing it: neither the viewport, the selection nor the
 * mounted pages change, and it works for every render backend.
 * @param options - Editor, page, size and cancellation.
 * @returns Canvas with the page content on white, without selection or editing controls.
 */
export async function drawClassicEditorPage(options: DrawClassicEditorPageOptions): Promise<HTMLCanvasElement> {
  const { editor, media, maxEdge, ownerDocument, signal } = options;
  signal.throwIfAborted();
  const page = compile(editor, ownerDocument).pages.find(item => item.pageIndex === options.page);
  if (page === undefined) throw new RangeError("The document has no such page.");
  const { pageRect, contentDisplayList } = page;
  const pictures = new Map<string, HTMLImageElement>();
  const urls: string[] = [];
  try {
    const keys = new Set(imagesOf(contentDisplayList.commands).flatMap(command => command.resourceKey === undefined ? [] : [command.resourceKey]));
    await Promise.all([...keys].map(async key => {
      try {
        const reference = parseQuireMediaResourceKey(key);
        const asset = reference && await media.resolver.resolve(reference);
        if (asset?.kind !== "image") return;
        const url = URL.createObjectURL(new Blob([new Uint8Array(asset.bytes)], { type: asset.mimeType }));
        urls.push(url);
        const image = ownerDocument.createElement("img");
        image.src = url;
        await image.decode();
        pictures.set(key, image);
      } catch { /* The page is still worth looking at with a placeholder. */ }
    }));
    signal.throwIfAborted();
    const canvas = ownerDocument.createElement("canvas");
    const target = canvas.getContext("2d");
    if (target === null) throw new Error("Drawing a page needs a Canvas 2D context.");
    const scale = maxEdge / Math.max(pageRect.width, pageRect.height);
    canvas.width = Math.max(1, Math.round(pageRect.width * scale));
    canvas.height = Math.max(1, Math.round(pageRect.height * scale));
    target.fillStyle = "#fff";
    target.fillRect(0, 0, canvas.width, canvas.height);
    // The display list is in document space; move this page to the origin.
    target.scale(scale, scale);
    target.translate(-pageRect.x, -pageRect.y);
    renderCanvasDisplayList({ displayList: { ...contentDisplayList, commands: withPictures(contentDisplayList.commands, pictures) }, target });
    return canvas;
  } finally {
    for (const url of urls) URL.revokeObjectURL(url);
  }
}
