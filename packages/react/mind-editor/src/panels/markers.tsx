import { useLayoutEffect, useRef, useState } from "react";
import { mindMapMarkerSvg } from "@quirekit/mind-map-simple";
import { focusMindMarker, mindMarkerChoices, mindMarkerHint, mindMarkerValues, type MindEditorMarkerValues } from "@quirekit/mind-editor/controls";
import { QuireToggleGroup } from "@quirekit/ui-react";
import type { MindControls } from "../types";

/** @param props - Single or multiple topic selection. @returns Localized marker groups with a shared, undoable batch change. */
export function Markers({ engine, t, state, revision, report }: MindControls) {
  const root = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<MindEditorMarkerValues>({});
  useLayoutEffect(() => {
    if (!state.busy) setValues(mindMarkerValues(engine.getDetails()));
  }, [engine, revision, state.selectionVersion, state.busy]);
  useLayoutEffect(() => { if (root.current) return focusMindMarker(root.current); }, []);
  const disabled = state.composing || !state.selectedCount;
  /** @param field - Marker family. @param value - The new value, or null to clear just this family. */
  async function pick(field: keyof MindEditorMarkerValues, value: string | null) {
    if (disabled || state.readOnly) return;
    const target = root.current?.ownerDocument.activeElement as HTMLElement | null;
    setValues(current => ({ ...current, [field]: value }));
    try { await engine.setDetails({ [field]: value }); }
    catch (reason) { if (root.current) report(reason, target); }
  }
  return <>
    <p className="qk-mind-editor__outline-note">{mindMarkerHint(state.selectedCount,t)}</p>
    <div className="qk-mind-editor__formatting-fields">
      <div ref={root} className="qk-mind-editor__markers" data-mind-field="marker" role="group" aria-label={t("topicMarkers")}>
        {mindMarkerChoices(values,t).map(({group,field,title,items,value}) =>
          <div key={group.group} className="qk-mind-editor__marker-group" data-mind-field={field} data-marker-group={group.group}>
            <span className="qk-mind-editor__marker-title" aria-hidden="true">{title}</span>
            <QuireToggleGroup label={title} items={items} value={value} readOnly={state.readOnly} disabled={disabled} variant="ghost" size="sm" columns={8}
              onValueChange={next => void pick(group.field, next[0] ?? null)}
              renderItem={(item,pressed) => <span title={item.label} className={pressed ? "qk-mind-editor__marker-icon qk-mind-editor__marker-icon--selected" :
                "qk-mind-editor__marker-icon"} dangerouslySetInnerHTML={{__html:mindMapMarkerSvg(item.value) ?? ""}}/>}/>
          </div>)}
      </div>
    </div>
  </>;
}
