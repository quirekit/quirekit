import { QuireIconProvider, quireIconRegistry } from "@quirekit/ui-react";
import { forwardRef, useEffect, useRef, useState } from "react";
import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";
import { useMindRecovery } from "./recovery";
import { createMindEditor, createMindEditorDrafts, bindMindEditorDrafts, mindCanvasGrid, mindEditorAppearance, mindEditorToolbar, mindEditorTranslator, platformShortcuts, readOutlineOpen,
  mindPanelTarget, openMindTopicMark, type MindPanelTarget, readPointerMode, runMindEditorCommand, writeOutlineOpen, writePointerMode, type MindEditorImportReport } from "@quirekit/mind-editor/controls";
import { useGraphWorkspace } from "@quirekit/editor-ui-react";
import { MindWorkspace } from "./workspace";
import type { MindEditorHandle, MindEditorProps } from "./types";

/** @param props - Source and host controls. @param ref - Native command surface. @returns A document workspace backed by one map engine. */
export const QuireMindEditor = forwardRef<MindEditorHandle, MindEditorProps>(function QuireMindEditor(props, ref) {
  const input = useRef<HTMLInputElement>(null), canvas = useRef<HTMLDivElement>(null);
  const selectionFrame = useRef<((state:MindMapEditorState) => void) | null>(null);
  const lifetime = useRef<AbortSignal | null>(null);
  const [pointerMode, setPointerMode] = useState(readPointerMode);
  const [outline, setOutline] = useState(readOutlineOpen);
  const [find, requestFind] = useState<{ ticket: number; mode: "find" | "replace" }>({ ticket: 0, mode: "find" });
  const [overview, showOverview] = useState(false);
  const [active, show] = useState<MindPanelTarget | null>(null);
  const panel = active?.name ?? "";
  const [file, setFile] = useState<File>();
  const [conversion, setConversion] = useState<MindEditorImportReport | null>(null);
  const [notice, report] = useState("");
  useEffect(() => { show(null); setFile(undefined); setConversion(null); report(""); showOverview(false); }, [props.document]);
  /** @param open - Persist only visibility changes made in this workspace. */
  function toggleOutline(open: boolean) { setOutline(open); writeOutlineOpen(open); }
  const recovery = useMindRecovery(props, report, name => { if (name) show({ name }); });
  const session = recovery.session;
  const controls = {...props, header:true, readOnly: !!props.readOnly || recovery.blocked};
  const workspace = useGraphWorkspace<MindEditorProps["document"], MindMapEditorState, MindEditorHandle>(controls, ref, {
    name: en => en ? "Mind map" : "思维导图",
    create: async (options, theme) => {
      lifetime.current = options.signal;
      const engine: MindMapEditor = await createMindEditor({ ...options, theme, pointerMode,
        readOnly: !!props.readOnly || !!props.recovery,
        onDraftChange: () => { if (!options.signal.aborted) session.change(); },
        ...props.topicKinds && { topicKinds:props.topicKinds },
        onOpenDetail(field) {
          if (options.signal.aborted) return;
          try {
            const next = openMindTopicMark(engine, field, options.container.ownerDocument);
            if (next) show(next);
          } catch (reason) { options.onError(reason); }
        },
        onStateChange(next) {
          // Panning updates the grid without rebuilding the toolbar or traversing the outline.
          if (!options.signal.aborted && canvas.current) Object.assign(canvas.current.style, mindCanvasGrid(next));
          if (!options.signal.aborted) selectionFrame.current?.(next);
          options.onStateChange(next);
        }});
      const drafts = createMindEditorDrafts(update => engine.applyContent(update), session.change);
      const handle = {...bindMindEditorDrafts(engine, drafts), drafts, finishRecovery: session.finish};
      if (options.signal.aborted) return handle;
      options.signal.addEventListener("abort", session.detach, {once:true});
      await engine.fit();
      if (options.signal.aborted) return handle;
      await session.begin(engine, drafts, props.document, props.title ?? props.document.root.text,
        props.recovery, options.container.ownerDocument);
      if (!options.signal.aborted) session.finishMount(props.document.root.id);
      return handle;
    },
    appearance: (editor, theme) => editor.setAppearance(mindEditorAppearance(theme)),
    selection: state => JSON.stringify([state.selectedId, state.selectionVersion, state.selectedAnnotation, state.rootText,
      state.selectedCount, state.selectedIsRoot, state.layout, state.structure, state.editingText, overview && [state.x,state.y,state.geometryVersion]]),
    tools: (state, _locked, en) => platformShortcuts(mindEditorToolbar(state, true, mindEditorTranslator(en ? "en" : "zh-CN"),
      {pointerMode, overviewOpen:overview, panel})),
    readOnlyAction: value => ["center","overview","find","print","annotations","details","format","fit-selection","pointer:marquee"].includes(value)
      || value.startsWith("export-") || value.startsWith("host:"),
    execute: async (editor, value, payload, locale, theme) => {
      const signal = lifetime.current, owner = canvas.current?.ownerDocument;
      if (!owner || !signal || signal.aborted) return;
      const state = editor.getState(), t = mindEditorTranslator(locale);
      if (value === "annotation-caption" && state.selectedAnnotation) {
        const id = state.selectedAnnotation.id;
        // Wait for the command button to hand focus back to the canvas.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!signal.aborted && editor.getState().selectedAnnotation?.id === id) editor.editAnnotationCaption(id);
        }));
        return;
      }
      if (value === "annotation-properties") return show({ name: "annotations" });
      if (value === "overview") return showOverview(open => !open);
      if (value === "find") { requestFind(current => ({ ticket: current.ticket + 1, mode: "find" })); return; }
      if (value === "import") return input.current?.click();
      if (value === "templates") { setFile(undefined); show({ name: "files" }); return; }
      if (value.startsWith("host:")) {
        if (state.selectedId && state.selectedCount === 1) props.topicActions?.find(item => item.id === value.slice(5))?.run(state.selectedId);
        return;
      }
      if (value === "pointer:marquee") {
        const next = payload === "select" || payload === "pan" ? payload : pointerMode === "select" ? "pan" : "select";
        editor.setPointerMode(next); writePointerMode(next); setPointerMode(next); return;
      }
      const next = mindPanelTarget(state, panel, value, payload === "panel");
      if (next !== undefined) {
        if (next === false) return;
        if (next === null) await editor.drafts.settled();
        if (!signal.aborted) {
          show(next);
          if (next === null && !editor.getState().composing) editor.focus();
        }
        return;
      }
      const result = await runMindEditorCommand(editor, value, t, theme.color.surface.page, owner, signal);
      if (signal.aborted) return;
      if (result !== undefined) setConversion(result);
      const live = editor.getState();
      if (!result?.diagnostics.length && !live.editingText && !live.composing && !value.startsWith("annotation:")) editor.focus();
    },
    workspaceErrors: true,
    renderWorkspace: scope => <><MindWorkspace {...scope} options={props} input={input} canvas={canvas} selectionFrame={selectionFrame} panel={panel} request={active?.request} file={file}
      outline={outline} find={find} showPanel={show} overview={overview} notice={notice} toggleOutline={toggleOutline}
      conversion={conversion} dismissConversion={() => setConversion(null)}
      finishFile={outcome => { show(null); setFile(undefined); if (outcome) setConversion(outcome); }}
      openFile={source => { setFile(source); show({ name: "files" }); }} close={() => scope.run(async editor => {
        await editor.drafts.settled();
        if (!lifetime.current?.aborted) { show(null); setFile(undefined); editor.focus(); }
      })}/>{recovery.modal(scope.locale)}</>
  });
  return <QuireIconProvider registry={quireIconRegistry}>{workspace}</QuireIconProvider>;
});
