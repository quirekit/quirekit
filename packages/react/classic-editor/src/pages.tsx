import { readQuireUnavailableImageCopy, type QuireMountedViewRenderEvent } from "@quirekit/view";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { bindMobileReading } from "./mobile/reading";
import { createClassicWordArtOutline, classicZoomControls, selectClassicZoom, createClassicEditorStageController, ClassicEditorUiControllerRuntime, readClassicEditorPageLayout, readClassicEditorPaginationText, summarizeClassicDocumentWords, formatClassicEditorSelection, summarizeClassicEditorSelection } from "@quirekit/classic-editor/shared";
import { EditorUIZoomControl } from "@quirekit/editor-ui-react";
import type { QuireKitTheme } from "@quirekit/ui-react";
import type { Editor } from "@quirekit/core-react";
import { useEditorState } from "@quirekit/core-react";

/**
 * The document owns its initial line length. Host resizing fits the paper without
 * moving text between lines or replacing the editor and its undo history.
 * @param container - Private view mount, inside the scrolling viewport.
 * @param theme - Inherited surface colors.
 * @param hints - Live hint flags shared by the two backends.
 * @param media - Mounted document resources.
 * @param en - Interface language.
 * @param pagination - Captures layout for file operations on the same document revision.
 * @param documentPages - The document profile supplies physical geometry for every section.
 * @returns Geometry shared by the Canvas and SVG adapters.
 */
export function createPages(container: HTMLElement, theme: QuireKitTheme, hints: {invisible:boolean;hidden:boolean},
  en:boolean, media:import("@quirekit/classic-editor/media").ClassicEditorMediaServices, pagination: ReturnType<typeof createPagination>, documentPages = false) {
  const parent = container.parentElement!;
  const staged = parent.classList.contains("qk-classic-editor__document-scroll-content");
  // Inline snapshots are nested under the live page mount. Only the outer viewport scrolls.
  const viewport = staged ? parent.parentElement! : parent.closest<HTMLElement>(".qk-classic-editor__workspace-viewport") ?? parent;
  viewport.classList.add("qk-classic-editor__workspace-viewport", "qk-scrollbars");
  const available = viewport.clientWidth || 826;
  const gap = !documentPages && available < 620 ? 8 : 16;
  const paper = Math.min(794, Math.max(1, available - 2 * gap));
  const width = paper + gap * 2;
  const inset = Math.floor(paper * (available < 620 ? 0.05 : 0.12));
  const page = {x:gap, y:gap, width:paper, height:1123};
  container.classList.add(staged ? "qk-classic-editor__canvas-mount" : "qk-classic-editor__page-mount");
  container.style.width = width + "px";
  return {
    mediaResolver:media.resolver, width, height:page.height + gap*2, scrollSource:"viewport" as const, scrollViewport:viewport, pageStack:true,
    ...!documentPages && {viewportPadding:{left:gap,top:gap,right:gap,bottom:gap}},
    // Explicit geometry takes priority over every section in the page model.
    // Size the host from the completed layout instead of overriding model geometry.
    ...!documentPages && {pageGeometry:{pageRect:page,bodyRect:{x:gap+inset,y:gap+inset,width:paper-inset*2,height:page.height-inset*2},pageGap:gap}},

    /** @param event - Document-space bounds from the active renderer. */
    onRender(event: QuireMountedViewRenderEvent) {
      const bounds = event.renderResult.layoutSnapshot.documentRect;
      const next = Math.ceil(bounds.x + bounds.width) + "px";
      if (documentPages && bounds.width > 0 && container.style.width !== next) container.style.width = next;
      pagination.accept(event.renderResult.layoutSnapshot);
    },
    hiddenTextViewMode:hints.hidden ? "formatting-inspection" as const : "normal" as const,
    unavailableImageCopy:readQuireUnavailableImageCopy(en ? "en" : "zh-CN"),
    surfaceConfig:{createWordArtOutline:() => createClassicWordArtOutline(container.ownerDocument),
      invisibleCharacters:{visible:()=>hints.invisible,color:theme.color.text.muted,opacity:theme.opacity.muted,
        pageBreakLabel:en ? "Page break":"分页符",columnBreakLabel:en ? "Column break":"分栏符"}},
    displayListStyles:{textFillStyle:theme.color.text.primary,
      pageFillStyle:theme.color.surface.page,documentFillStyle:theme.color.surface.workspace}
  };
}

/** @param editor - Active source. @returns What is selected, in the words the Vue status bar uses. */
function readSelection(editor: Editor) {
  return summarizeClassicEditorSelection(editor.state.pm.selection);
}

/** @param before - Shown summary. @param after - Current summary. @returns Whether the status bar would say the same. */
function sameSelection(before: ReturnType<typeof readSelection>, after: ReturnType<typeof readSelection>) {
  return before.kind === after.kind && before.count === after.count;
}

/**
 * @param props - Active editing session and its scrolling viewport.
 * @returns The product's zoom controls, or just responsive fitting in embedded mode.
 */
export function PageStatus({editor, mount, show, en, readOnly, setStatusHost, compact, pagination}: {
  compact: boolean; pagination: ReturnType<typeof createPagination>;
  editor: Editor; mount: HTMLElement; show: boolean; en: boolean; readOnly: boolean; setStatusHost: (host: HTMLSpanElement | null) => void;
}) {
  // A compact detour must not overwrite the desktop reader's chosen mode.
  const [desktop] = useState(() => new ClassicEditorUiControllerRuntime(true, false));
  const [subscribe] = useState(() => desktop.subscribe.bind(desktop));
  const state = useSyncExternalStore(subscribe, () => desktop.state, () => desktop.state);
  const selected = useEditorState(show ? editor : null, readSelection, sameSelection);
  const words = useEditorState(show ? editor : null, readWordCount);
  useLayoutEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const documentScrollContent = mount.parentElement!;
    const viewport = documentScrollContent.parentElement!;
    const root = viewport.closest<HTMLElement>(".qk-editor-workspace")!;
    const toolbar = viewport.previousElementSibling;
    const ui = compact ? new ClassicEditorUiControllerRuntime(false, false) : desktop;
    // The contribution mounts in the fixed header while its cards scroll with the page.
    const stage = createClassicEditorStageController({
      root, workspaceViewport: viewport, documentScrollContent, canvasMount: mount,
      ...(toolbar instanceof HTMLElement && {workspaceToolbar:toolbar}),
      get documentSidebar() { return pagination.sidebar; }
    }, (value, mode) => ui.resolveFitZoom(value, mode));
    const apply = () => stage.setZoom(ui.state.zoom, ui.state.zoomMode);
    const release = ui.subscribe(apply);
    const mobile = compact ? bindMobileReading(editor, viewport, ui, stage, en) : undefined;
    apply();
    const detach = pagination.observeLayout(stage);
    return () => {
      detach();
      mobile?.();
      release();
      stage.destroy();
    };
  }, [desktop,mount,compact,pagination,en,editor]);
  if (!show) return null;
  const status = readOnly ? (en ? "Read only" : "只读") : selected ? formatClassicEditorSelection(en ? "en" : "zh-CN", selected) : null;
  return <footer className="qk-editor-status-bar qk-layout-spread">
    <div className="qk-layout-row qk-layout-grow qk-layout-clip">
      <span className="qk-layout-truncate">{words && (en ? words.runs + (words.runs === 1 ? " word" : " words") : words.characters + " 字")}</span>
      <span ref={setStatusHost} className="qk-layout-row"/>
    </div>
    <span>{status}</span>
    <EditorUIZoomControl className="qk-classic-editor__zoom" {...classicZoomControls(en, state.zoom, state.zoomMode)}
      onZoom={value => desktop.setZoom(value)} onSelect={value => selectClassicZoom(desktop, value)}/>
  </footer>;
}

/** @param editor - Mounted document. @returns Retained summaries shared with the Vue status bar. */
function readWordCount(editor: Editor) {
  return summarizeClassicDocumentWords(editor.state.doc);
}

/** @returns The current accepted page and field projections, validated against the requested source revision. */
export function createPagination() {
  let current: QuireMountedViewRenderEvent["renderResult"]["layoutSnapshot"] | undefined;
  let stage: ReturnType<typeof createClassicEditorStageController> | undefined;
  let sidebar: HTMLElement | undefined;
  const listeners = new Set<() => void>();
  return {
    paper: {
      /** @param x - Client abscissa. @param y - Client ordinate. @returns Whether a mounted page owns the pointer. */
      containsPagePoint(x:number, y:number) { return stage?.containsPagePoint(x,y) ?? false; },
      /** @param y - Client ordinate. @returns The laid out page containing this point. */
      readPageRect(y:number): ReturnType<ReturnType<typeof createClassicEditorStageController>["readPageRect"]> | undefined { return stage?.readPageRect(y); },
      /** @returns Every sheet with the text it shows; empty before the first layout. */
      readPages(): ReturnType<ReturnType<typeof createClassicEditorStageController>["readPages"]> { return stage?.readPages() ?? []; },
      /** @param listener - Reposition a document companion. @returns Removal independent of viewport replacement. */
      subscribe(listener:() => void) {
        listeners.add(listener);
        return () => {listeners.delete(listener);};
      }
    },
    /** @returns Visible companion column, if supplied by the active preset. */
    get sidebar() { return sidebar; },
    /** @param host - Companion element mounted by the active preset. */
    setSidebar(host: HTMLElement | null) {
      const root = (host ?? sidebar)?.closest<HTMLElement>(".qk-editor-workspace");
      if (root && host) {
        root.dataset.rightSidebar = "open";
        root.dataset.rightSidebarScrollOwner = "workspace";
      } else if (root) {
        delete root.dataset.rightSidebar;
        delete root.dataset.rightSidebarScrollOwner;
      }
      sidebar = host ?? undefined;
      stage?.schedule();
    },
    /** @param snapshot - Latest completed render on either backend. */
    accept(snapshot: NonNullable<typeof current>) {
      current = snapshot;
      stage?.setDocumentLayout(snapshot.documentRect, snapshot.pages);
    },
    /** @param target - Current viewport owner. @returns Teardown when leaving this layout. */
    observeLayout(target: ReturnType<typeof createClassicEditorStageController>) {
      stage = target;
      const release = target.subscribe(() => { for (const listener of listeners) listener(); });
      if (current) target.setDocumentLayout(current.documentRect, current.pages);
      return () => { release(); if (stage === target) stage = undefined; };
    },
    /** @param doc - Export source. @returns Physical pages for this exact source. */
    readPageLayout(doc: Editor["state"]["doc"]): ReturnType<typeof readClassicEditorPageLayout> { return readClassicEditorPageLayout(current, doc); },
    /** @param doc - Export source. @returns Computed field text on those pages. */
    readPaginationText(doc: Editor["state"]["doc"]) { return readClassicEditorPaginationText(current, doc); }
  };
}
