import { textDiagramTemplates } from "@quirekit/text-diagram";
import { textDiagramMessages } from "../locale/messages";
import type { DiagramDraft, DiagramWorkspaceOptions } from "./types";

export const diagramTitles = { mermaid:"Mermaid", plantuml:"PlantUML", dot:"Graphviz" };
const grammars = [
  { value:"mermaid", label:"Mermaid" }, { value:"plantuml", label:"PlantUML" }, { value:"dot", label:"Graphviz / DOT" }
] as const;

/** @param settings - Host permissions and copy. @param state - Active source. @returns A common set of controls and permissions. */
export function diagramControls(settings: DiagramWorkspaceOptions, state: DiagramDraft) {
  const t = textDiagramMessages(settings.locale);
  const languages = grammars.filter(item => !settings.languages || settings.languages.includes(item.value));
  const templates = textDiagramTemplates(settings.locale).filter(item => item.language === state.language);
  const current = !!state.previewUrl && !state.pending && languages.some(item => item.value === state.language);
  return {
    t, languages, templates, current,
    templateItems: templates.map(item => ({ value:item.id, label:item.label })),
    panes: [{value:"source",label:t.source}, {value:"preview",label:t.preview}],
    outputs: [{kind:"command" as const,value:"svg",label:t.svg},{kind:"command" as const,value:"png",label:t.png}],
    exportReason:state.busy ? t.wait : state.pending ? t.loading : current ? undefined : t.requiresPreview,
    canSave:current && !state.composing && !state.busy,
    status:state.pending ? t.loading : state.error ? t.requiresPreview : t.empty
  };
}
