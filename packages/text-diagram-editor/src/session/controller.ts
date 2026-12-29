import { prepareTextDiagramSave, textDiagramLanguage, textDiagramTemplates,
  type TextDiagramLanguage, type TextDiagramSnapshot } from "@quirekit/text-diagram";
import { renderTextDiagram, rasterizeTextDiagram } from "@quirekit/text-diagram/browser";
import { diagramControls, diagramTitles } from "./model";
import type { DiagramDraft, DiagramWorkspaceOptions } from "./types";

/**
 * One edit request per session. Both adapters subscribe to the same immutable snapshots.
 * @param initial - Revision, DOM owner and initial display preferences.
 * @returns Source, render and commit authority with an explicit mount lifetime.
 */
export function createDiagramWorkspace(initial: DiagramWorkspaceOptions) {
  const { request, ownerDocument: owner } = initial;
  let settings = initial;
  const drafts = new Map<TextDiagramLanguage, string>();
  const listeners = new Set<(changed: boolean) => void>();
  const {language,source} = request.document.document;
  let state: DiagramDraft = {language,source,title:request.document.title,
    template:textDiagramTemplates(settings.locale).find(item => item.language === language)!.id,
    previewUrl:"", pending:true, busy:false, composing:false, sourceLimit:false, error:"", detail:""};
  let view = { ...state, ...diagramControls(settings,state) };
  let lifetime: AbortController | undefined, render: AbortController | undefined;
  let snapshot: TextDiagramSnapshot | undefined, timer: ReturnType<typeof setTimeout> | undefined;

  /** @param patch - Changes published atomically with the corresponding control state. */
  function update(patch: Partial<DiagramDraft>) {
    const previous = state;
    state = {...state,...patch};
    view = {...state,...diagramControls(settings,state)};
    const changed = state.source !== previous.source || state.language !== previous.language || state.title !== previous.title;
    for (const notify of listeners) notify(changed);
  }
  /** Releases only resources associated with the outgoing preview. */
  function retire() {
    clearTimeout(timer);
    render?.abort();
    snapshot = undefined;
    if (state.previewUrl) owner.defaultView!.URL.revokeObjectURL(state.previewUrl);
  }
  /** @param cause - A non-aborted failure. */
  function fail(cause: unknown) {
    update({ error:view.t.error, detail:(cause instanceof Error ? cause.message : String(cause)).slice(0,1000) });
  }
  /** @returns Completion of a single cancellable preview. */
  async function refresh() {
    if (!lifetime || state.composing || state.busy) return;
    retire();
    const job = render = new AbortController();
    update({pending:true, previewUrl:"", error:"", detail:""});
    try {
      const result = await renderTextDiagram(state.language,state.source,{signal:job.signal,ownerDocument:owner});
      if (job.signal.aborted) return;
      const previewUrl = owner.defaultView!.URL.createObjectURL(new Blob([result.svg], {type:"image/svg+xml"}));
      snapshot = result;
      update({previewUrl,pending:false});
    } catch (cause) {
      if (!job.signal.aborted) { fail(cause); update({pending:false}); }
    }
  }
  /** @param patch - Source identity change. Invalidate immediately, including while IME owns the text. */
  function revise(patch: Partial<DiagramDraft>) {
    if (state.busy) return;
    retire();
    update({...patch,pending:true,previewUrl:""});
    if (lifetime && !state.composing) timer = setTimeout(refresh,400);
  }
  /** @param language - Active grammar from the shared selector. */
  function changeLanguage(language: string | undefined) {
    const next = textDiagramLanguage(language ?? "");
    if (!next || state.busy || next === state.language || !view.languages.some(item => item.value === next)) return;
    drafts.set(state.language,state.source);
    const example = textDiagramTemplates(settings.locale).find(item => item.language === next)!;
    revise({language:next, title:state.title === diagramTitles[state.language] ? diagramTitles[next] : state.title,
      source:drafts.get(next) ?? example.source, template:example.id,sourceLimit:false});
  }
  /** @param format - Output requested for this immutable preview. @returns True only on an accepted host save. */
  async function output(format: "svg" | "png" | "save"): Promise<boolean> {
    if (!lifetime || !view.canSave || !snapshot) return false;
    const {signal} = lifetime, current = snapshot;
    update({busy:true,error:"",detail:""});
    try {
      if (format === "save") {
        const image = await rasterizeTextDiagram(current,owner,signal);
        signal.throwIfAborted();
        const result = await request.commit(prepareTextDiagramSave(request.document,image,state.title));
        signal.throwIfAborted();
        if (result === "saved") return true;
        update({error:view.t[result]});
      } else {
        const urls = owner.defaultView!.URL, link = owner.createElement("a");
        link.download = current.language + "." + format;
        link.href = format === "svg" ? urls.createObjectURL(new Blob([current.svg],{type:"image/svg+xml"}))
          : (await rasterizeTextDiagram(current,owner,signal)).dataUrl;
        signal.throwIfAborted();
        try { link.click(); } finally { if (format === "svg") setTimeout(() => urls.revokeObjectURL(link.href),1000); }
      }
    } catch (cause) { if (!signal.aborted) fail(cause); }
    finally { if (!signal.aborted) update({busy:false}); }
    return false;
  }
  return {
    /** @returns The last published state, stable between notifications. */
    read: () => view,
    /** @param listener - Adapter invalidation with a flag for authored content changes. @returns Subscription cleanup. */
    subscribe(listener: (changed: boolean) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** Starts the preview after mount. @returns Cleanup, also safe for a StrictMode remount. */
    mount() {
      lifetime = new AbortController();
      state = {...state,busy:false};
      revise({});
      return () => { lifetime?.abort(); lifetime = undefined; retire(); };
    },
    /** @param locale - New locale. @param languages - Allowed grammars. */
    configure(locale?: string, languages?: readonly TextDiagramLanguage[]) {
      if (settings.locale === locale && settings.languages === languages) return;
      settings = {...settings,locale,languages};
      update({});
    },
    changeLanguage, refresh, output,
    /** @param value - A controlled field edit, never an implicit template application. */
    edit(value: Partial<Pick<DiagramDraft,"title"|"source"|"template"|"sourceLimit"|"composing">>) {
      if (state.busy) return;
      if (value.source !== undefined && value.source !== state.source || value.composing !== undefined && value.composing !== state.composing) revise(value);
      else update(value);
    },
    /** Apply the selected example without changing other grammars' drafts. */
    applyTemplate() {
      const item = view.templates.find(option => option.id === state.template);
      if (item && !state.busy) revise({source:item.source,sourceLimit:false});
    }
  };
}
