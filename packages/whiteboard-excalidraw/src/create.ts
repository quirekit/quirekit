/// <reference path="./styles.d.ts" />
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { WhiteboardError, readWhiteboardDocument, readWhiteboardScene, whiteboardMaximumBytes, whiteboardWebAddress } from "@quirekit/whiteboard";
import type { WhiteboardEditor, WhiteboardEditorOptions } from "./types";
import { captureScene, snapshotScene } from "./snapshot";
import { trackDraftInput } from "./input";
import { whiteboardLanguage } from "./locale";
import { openLibrary } from "./library/storage";
import { validateItems } from "./library/items";
import { commonJsExports } from "./interop";

/** @param options - One host and independent source. @returns Ready, disposable runtime loaded on demand. */
export async function createExcalidrawWhiteboard(options: WhiteboardEditorOptions): Promise<WhiteboardEditor> {
  const document = readWhiteboardDocument(options.document);
  if (document.scene.quirekitPages) throw new WhiteboardError("pages", "请使用灵感白板编辑多页原稿");
  options.signal?.throwIfAborted();
  const [reactModule, clientModule, upstream, panels, website] = await Promise.all([
    import("react"), import("react-dom/client"), import("@excalidraw/excalidraw"), import("./workspace/panels"),
    import("./workspace/website"), import("@excalidraw/excalidraw/index.css")
  ]);
  const React = commonJsExports(reactModule, "createElement"), { createRoot } = commonJsExports(clientModule, "createRoot");
  options.signal?.throwIfAborted();
  const container = options.container, owner = container.ownerDocument;
  const draftInput = trackDraftInput(container);
  const root = createRoot(container);
  let api: ExcalidrawImperativeAPI | undefined, dead = false, composing = false, readOnly = !!options.readOnly, theme = options.theme ?? "light";
  let locale = whiteboardLanguage(options.locale);
  let previousElements: unknown, previousBackground: unknown, initialized = false;
  let resolveReady: () => void = () => {}, rejectReady: (error: unknown) => void = () => {};
  const ready = new Promise<void>((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  const library = openLibrary(owner);
  let { items, temporary } = library;
  let origins = options.embedOrigins;
  const initialData = { ...document.scene, libraryItems: items, scrollToContent: true, appState: { ...document.scene.appState, currentItemFontFamily: 2 } } as unknown as ExcalidrawInitialDataState;
  const observer = new ResizeObserver(() => api?.refresh());
  observer.observe(container);

  /** @param event - Native input owned by the inner editor. */
  function isolate(event: Event): void { event.stopPropagation(); }
  /** @param event - Native IME phase. */
  function composition(event: Event): void { composing = event.type === "compositionstart"; }
  for (const name of ["keydown", "keyup", "copy", "cut", "paste"]) container.addEventListener(name, isolate);
  container.addEventListener("compositionstart", composition); container.addEventListener("compositionend", composition);

  /** @returns Whether an asynchronous operation can still mutate this instance. */
  function editable(): boolean { return !dead && !readOnly; }

  /** Restores keyboard ownership to this drawing surface when a panel closes. */
  function focus(): void { if (!dead) container.querySelector<HTMLElement>(".excalidraw")?.focus({ preventScroll: true }); }

  /** Keeps unvalidated scene drops from bypassing the workspace import and draft confirmation. @param event - Native drop. */
  function drop(event: DragEvent): void {
    const transfer = event.dataTransfer;
    if (!transfer || (!transfer.types.includes(upstream.MIME_TYPES.excalidrawlib)
      && !Array.from(transfer.files).some(file => !/^image\/(png|jpeg|gif|webp)$/u.test(file.type)))) return;
    event.preventDefault(); event.stopPropagation();
    api?.setToast({ message: locale === "en" ? "Use Import to open a drawing or library." : "请通过导入功能打开白板或素材库。", closable: true });
  }
  container.addEventListener("drop", drop, true);

  /** Reprojects permission/theme/language without replacing the scene or React root. */
  function render(): void {
    const props: ExcalidrawProps = { initialData, theme, langCode: locale, viewModeEnabled: readOnly, handleKeyboardGlobally: false, autoFocus: true,
      children: React.createElement(panels.Panels, { current, focus, owner, english: locale === "en", editable, items, temporary }),
      validateEmbeddable: link => !!whiteboardWebAddress(link),
      /** @param element - Native card. @param state - Live activation. @returns A passive preview until requested. */
      renderEmbeddable(element, state) {
        const active = state.activeEmbeddable;
        return React.createElement(website.Website, { element, english: locale === "en", origins: readOnly ? [] : origins,
          active: !readOnly && active?.state === "active" && active.element.id === element.id });
      },
      /** @param data - Clipboard scene. @returns Whether the native editor may insert the content. */
      onPaste(data) {
        if (!editable()) return false;
        if (!data.elements?.some(item => item.type === "iframe")) return true;
        api?.setToast({ message: locale === "en" ? "HTML frames are not supported." : "暂不支持插入 HTML 框。", closable: true });
        return false;
      },
      /** @param next - Local collection from native selection actions and the asset picker. */
      onLibraryChange(next) {
        if (dead || (items.length === next.length && next.every((item, i) => items[i]?.id === item.id))) return;
        try { items = validateItems(next); }
        catch {
          api?.setToast({ message: locale === "en" ? "Cannot add these items." : "无法添加这些素材。", closable: true });
          void api?.updateLibrary({ libraryItems: items });
          return;
        }
        temporary = !library.write(items);
        render();
      },
      UIOptions: { canvasActions: { loadScene: false, saveToActiveFile: false, export: false, toggleTheme: false } },
      /** @param value - Public upstream API after mount. */
      excalidrawAPI(value) { api = value; resolveReady(); },
      /** @param elements - Upstream scene reference. @param state - Small viewport/tool projection. */
      onChange(elements, state) {
        if (dead) return;
        if (api) panels.routePanels(api, state, locale === "en");
        if (initialized && (previousElements !== elements || previousBackground !== state.viewBackgroundColor)) options.onChange?.();
        previousElements = elements; previousBackground = state.viewBackgroundColor; initialized = true;
        options.onStateChange?.({ tool: state.activeTool.type, zoom: state.zoom.value, composing });
      } };
    root.render(React.createElement(upstream.Excalidraw, props));
  }

  /** @returns Live upstream API; late work cannot resurrect a destroyed editor. */
  function current(): ExcalidrawImperativeAPI { if (dead || !api) throw new WhiteboardError("closed", "白板已经关闭"); return api; }
  /** @returns Completion of the browser input boundary before serialization. */
  async function flush(): Promise<void> {
    current();
    if (composing) throw new WhiteboardError("composing", "请先完成当前文字输入");
    const active = owner.activeElement;
    if (active && container.contains(active) && "blur" in active) (active as HTMLElement).blur();
    await new Promise<void>(resolve => owner.defaultView!.requestAnimationFrame(() => owner.defaultView!.requestAnimationFrame(() => resolve())));
    current();
  }
  /** Releases every resource, including cancellation before React calls its API ref. */
  function destroy(): void {
    if (dead) return; dead = true;
    container.removeEventListener("drop", drop, true);
    draftInput.destroy(); observer.disconnect(); root.unmount();
    for (const name of ["keydown", "keyup", "copy", "cut", "paste"]) container.removeEventListener(name, isolate);
    container.removeEventListener("compositionstart", composition); container.removeEventListener("compositionend", composition);
    options.signal?.removeEventListener("abort", abort);
    rejectReady(new DOMException("Whiteboard closed", "AbortError"));
  }
  /** Cancels in-flight mount and prevents late host writes. */
  function abort(): void { destroy(); }
  options.signal?.addEventListener("abort", abort, { once: true });
  render();
  try { await ready; options.signal?.throwIfAborted(); }
  catch (error) { destroy(); throw error; }
  return {
    /** @returns Detached native source without ending active text editing or changing focus. */
    captureDraft() { return draftInput.stable() ? captureScene(current(), upstream.serializeAsJSON) : null; },
    /** @returns Detached source after native input commits. */
    async getScene() { await flush(); return captureScene(current(), upstream.serializeAsJSON); },
    /** @returns PNG and source from one immutable capture. */
    async snapshot() { await flush(); const scene = captureScene(current(), upstream.serializeAsJSON); const result = await snapshotScene(scene, owner, upstream.exportToCanvas); current(); return result; },
    /** @param source - Local Excalidraw JSON. @returns Validated replacement completion. */
    async importScene(source) {
      if (readOnly) throw new WhiteboardError("boardReadonly", "白板为只读");
      if (source.length > whiteboardMaximumBytes) throw new WhiteboardError("tooLarge", "白板超过 16 MB");
      const scene = readWhiteboardScene(JSON.parse(source));
      if (scene.quirekitPages) throw new WhiteboardError("pages", "请使用灵感白板编辑多页原稿");
      await flush();
      if (readOnly) throw new WhiteboardError("boardReadonly", "白板为只读");
      const restored = upstream.restore(scene as unknown as Parameters<typeof upstream.restore>[0], null, null);
      const target = current();
      target.addFiles(Object.values(restored.files ?? {}));
      target.updateScene({ elements: restored.elements, appState: restored.appState, captureUpdate: upstream.CaptureUpdateAction.IMMEDIATELY });
      target.scrollToContent();
    },
    /** @param tool - Explicit drawing tool. */
    setTool(tool) { if (!readOnly || tool === "hand" || tool === "selection") current().setActiveTool({ type: tool }); },
    /** @param value - Current host permission. */
    setReadOnly(value) { if (dead) return; readOnly = value; render(); },
    /** @param value - Host permission changes must revoke any active website immediately. */
    setEmbedOrigins(value) { if (dead || origins === value) return; origins = value; render(); },
    /** @param value - Current chrome scheme. */
    setTheme(value) { if (dead) return; theme = value; render(); },
    /** @param value - Host UI language; preserves the mounted source, focus and history. */
    setLocale(value) { if (dead) return; const next = whiteboardLanguage(value); if (next === locale) return; locale = next; render(); },
    /** Fits current elements without modifying source. */
    fit() { current().scrollToContent(undefined, { fitToViewport: true }); },
    /** @param factor - Relative viewport multiplier. */
    zoom(factor) { const target = current(); target.updateScene({ appState: { zoom: { value: Math.max(.1, Math.min(4, target.getAppState().zoom.value * factor)) as ReturnType<ExcalidrawImperativeAPI["getAppState"]>["zoom"]["value"] } }, captureUpdate: upstream.CaptureUpdateAction.NEVER }); },
    focus,
    destroy
  };
}
