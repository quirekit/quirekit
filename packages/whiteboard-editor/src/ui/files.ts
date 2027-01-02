import { outgoing } from "../board/files/exchange/scene";
import { bindEditorToolbar, type EditorToolbarPlugin } from "@quirekit/editor-ui/workspace";
import type { QuireKitMenuEntry, QuireKitToolbarEntry } from "@quirekit/ui";
import { WhiteboardError, whiteboardExtension, whiteboardMaximumBytes } from "@quirekit/whiteboard";
import type { WhiteboardEditor } from "../board/types";
import type { WhiteboardMessages } from "../locale/types";
import { downloadWhiteboardFile } from "./download";

/**
 * @param text - Shared locale for the file menu and toolbar.
 * @param unavailable - Reason why the live scene is unavailable for any action.
 * @param book - Whether the source includes page metadata.
 * @param blocked - Additional reason why replacing the scene is forbidden.
 * @param regions - Number of extra images on this page.
 * @param pdf - This document has a fixed PDF underlay.
 * @returns Current file actions in product order.
 */
export function whiteboardFileItems(
  text: WhiteboardMessages,
  unavailable?: string,
  blocked?: string,
  book = false,
  regions = 0,
  pdf = false
) {
  return [
    { value: "import", label: text.importFile, text: text.import, icon: "fileInput", reason: unavailable ?? blocked },
    {
      value: "source",
      label: text.exportSource,
      text: text.source,
      icon: "download",
      suffix: book ? ".qboard" : ".excalidraw",
      reason: unavailable
    },
    ...(pdf
      ? [
          {
            value: "pdf",
            label: text.exportPdf ?? "PDF",
            text: text.exportPdf ?? "PDF",
            icon: "download",
            suffix: ".pdf",
            reason: unavailable
          }
        ]
      : []),
    {
      value: "png",
      label: regions ? text.exportArchive.replace("{count}", String(regions + 1)) : text.exportPng,
      text: regions ? text.image + " (" + (regions + 1) + ")" : text.image,
      fileKind: "image" as const,
      ...(!regions && { suffix: ".png" }),
      reason: unavailable
    }
  ];
}

/**
 * @param text - One locale shared by both layouts.
 * @param unavailable - Loading or in-flight action.
 * @param book - Whether the source includes page metadata.
 * @param blocked - Additional denial for import in read-only contexts.
 * @param regions - Number of extra images on this page.
 * @param pdf - Enable a separate annotated PDF copy.
 * @param fixedViewport - Suppress manual fit controls on host-positioned writing surfaces.
 * @returns File menu, desktop toolbar and canvas controls with identical permissions.
 */
export function whiteboardControls(
  text: WhiteboardMessages,
  unavailable?: string,
  blocked?: string,
  book = false,
  regions = 0,
  fixedViewport = false,
  pdf = false
) {
  const files = whiteboardFileItems(text, unavailable, blocked, book, regions, pdf);
  return {
    toolbar: files.map(({ reason, ...item }) => ({
      ...item,
      ...(reason ? { disabled: true, disabledReason: reason } : {})
    })),
    directory: files.map((item) => ({ ...item, disabled: !!item.reason })),
    viewport: fixedViewport
      ? []
      : [{ value: "fit", label: text.fit, text: text.fit, icon: "maximize", disabled: !!unavailable }]
  };
}

/**
 * @param controls - Localized product file and viewport actions.
 * @param plugins - Framework-independent host contributions.
 * @param locked - Current edit permission including a pending local draft.
 * @returns One command router for desktop toolbar, narrow file menu and footer.
 */
export function bindWhiteboardControls<Engine>(
  controls: ReturnType<typeof whiteboardControls>,
  plugins: readonly EditorToolbarPlugin<Engine>[] | undefined,
  locked: boolean
) {
  const toolbar = bindEditorToolbar([...controls.toolbar, ...controls.viewport], plugins, "home", locked);
  const items = toolbar.items.filter((item) => item.value !== "fit");
  /** @param entries - File controls and user contributions. @returns Matching mobile menu actions and groups. */
  function directory(entries: readonly QuireKitToolbarEntry[]): QuireKitMenuEntry[] {
    return entries.map((item) => {
      const file = controls.directory.find((entry) => entry.value === item.value);
      const base = {
        ...file,
        value: item.value,
        label: item.label,
        icon: item.icon,
        disabled: !!item.disabled,
        reason: item.disabledReason
      };
      if (item.kind === "separator") return { ...base, kind: "separator" };
      if (item.children) return { ...base, kind: "group", children: directory(item.children) };
      if (item.items) return { ...base, kind: "submenu", children: item.items };
      return base;
    });
  }
  return {
    toolbar: items,
    directory: directory(items),
    viewport: toolbar.items.filter((item) => item.value === "fit"),
    execute: toolbar.execute
  };
}

/** @param file - User-selected board. @returns The bounded source for the scene importer. */
export async function readWhiteboardFile(file: File): Promise<string> {
  if (file.size > whiteboardMaximumBytes) throw new WhiteboardError("tooLarge", "白板超过 16 MB");
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    const { importWhiteboardPdf } = await import("../board/pdf/file");
    return JSON.stringify(await importWhiteboardPdf(new Uint8Array(await file.arrayBuffer())));
  }
  if (/\.(png|svg)$/i.test(file.name) || /^image\/(png|svg\+xml)$/i.test(file.type)) {
    try {
      if (/\.svg$/i.test(file.name) || file.type === "image/svg+xml") {
        const { svgSource } = await import("../board/files/exchange/metadata");
        return await svgSource(await file.text());
      }
      const { pngSource } = await import("../board/files/exchange/png");
      return await pngSource(file);
    } catch {
      throw new WhiteboardError("imageSource", "图片没有可读取的白板源数据");
    }
  }
  return file.text();
}

/**
 * @param owner - Window containing the board.
 * @param editor - Live board, including unsaved edits.
 * @param title - Current document title.
 * @param format - Original editable scene or rendered image.
 * @param signal - Optional workspace lifetime.
 * @returns Completion of the requested download.
 */
export async function exportWhiteboardFile(
  owner: Document,
  editor: WhiteboardEditor,
  title: string,
  format: "source" | "png" | "pdf",
  signal?: AbortSignal
): Promise<void> {
  if (format === "pdf") {
    const scene = await editor.getScene();
    const { annotated } = await import("../board/pdf/paint");
    const bytes = await annotated(owner, scene, editor.inkRenderers, signal);
    if (!signal?.aborted)
      downloadWhiteboardFile(
        owner,
        new Blob([Uint8Array.from(bytes)], { type: "application/pdf" }),
        title + "-annotated.pdf"
      );
    return;
  }
  if (format === "source") {
    const source = await editor.getScene();
    const blob = new Blob([JSON.stringify(outgoing(source))], { type: "application/json" });
    if (!signal?.aborted) downloadWhiteboardFile(owner, blob, title + whiteboardExtension(source));
    return;
  }
  const pageImage = editor.hasPdf;
  const { scene, preview } = await editor.snapshotPage();
  const image = await (await fetch(preview.dataUrl, signal ? { signal } : {})).blob();
  if (pageImage) {
    if (!signal?.aborted) downloadWhiteboardFile(owner, image, title + ".png");
    return;
  }
  const { exportImages } = await import("../board/render/regions");
  const { blob, suffix } = await exportImages(owner, scene, image, signal, editor.inkRenderers);
  if (!signal?.aborted) downloadWhiteboardFile(owner, blob, title + suffix);
}

/** Accepted scene replacements and additive topic sources in both host pickers. */
export const whiteboardFileAccept = ".qboard,.pdf,.excalidraw,.png,.svg,.json,.md,.markdown,.txt,application/json";

/** @param editor - Live instance. @returns Formats with installed readers. */
export function whiteboardAccept(editor?: WhiteboardEditor | null): string {
  return whiteboardFileAccept + (editor?.professionalFormats ? ",.qmind,.xmind" : "");
}

/** @param editor - Mounted drawing surface. @param file - Explicitly chosen file.
 * @returns True for additive imports. Board replacements keep the existing unsaved-work check.
 */
export async function insertWhiteboardTopics(editor: WhiteboardEditor, file: File): Promise<boolean> {
  if (!editor.insertTopics) return false;
  if (/\.json$/i.test(file.name)) {
    if (file.size > whiteboardMaximumBytes) return false;
    try {
      const candidate = JSON.parse(await file.text());
      if (!candidate?.root || candidate.type === "excalidraw") return false;
    } catch {
      return false;
    }
  } else if (!/\.(md|markdown|txt|qmind|xmind)$/i.test(file.name)) return false;
  await editor.insertTopics(file);
  return true;
}
