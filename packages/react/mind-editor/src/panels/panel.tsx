import { useRef } from "react";
import { mindMapThemes, type MindMapStylePatch } from "@quirekit/mind-map";
import { Markers } from "./markers";
import { useMindFormatting } from "../selection/formatting";
import { mindEditorAnnotationKinds, applyMindEditorTheme, mindStyleColorFields, mindStyleHint, mindStyleOptions, mindStylePatch, mindStyleSelectors,
  themeKeys } from "@quirekit/mind-editor/controls";
import { QuireButton, QuireColorPicker, QuireIcon, QuireIconButton, QuireSelect } from "@quirekit/ui-react";
import type { MindControls, MindPanelProps } from "../types";
import { Annotations } from "./annotations";
import { Details } from "./details";
import { Files } from "../files/panel";

/** @param props - Current panel and selection. @returns Native properties sidebar. */
export function Panel(props: MindPanelProps) {
  const {panel,t,close,state} = props;
  // Selection changes remount the form. Keep file chooser ownership at the panel boundary.
  const openedImage = useRef<MindPanelProps["request"]>(undefined);
  if (panel === "files") return <Files {...props}/>;
  const markers = panel === "markers";
  const format = panel === "format", annotation = panel === "annotations";
  const label = t(markers ? "topicMarkers" : format ? "formatTopic" : annotation ? "annotations" : "details");
  const selected = annotation && state.selectedAnnotation;
  return <aside className="qk-mind-editor__formatting" aria-label={label} onKeyDown={event => {
    // Portaled pickers and feedback own Escape. Their React ancestor must not submit the panel draft.
    if (!event.nativeEvent.composedPath().includes(event.currentTarget)) return;
    event.stopPropagation();
    if (!event.defaultPrevented && event.key === "Escape" && !event.nativeEvent.isComposing && event.keyCode !== 229) { event.preventDefault(); close(); }
  }}>
    <header className="qk-mind-editor__outline-header"><strong>{selected ? t(mindEditorAnnotationKinds[selected.kind].label) : label}</strong>
      <QuireIconButton inline className="qk-panel-close" label={t(markers ? "closeMarkers" : format ? "closeFormat" :
        annotation ? "closeAnnotations" : "closeDetails")} onClick={close}><QuireIcon name="close"/></QuireIconButton>
    </header>
    {panel === "details" && <p className="qk-mind-editor__outline-note">{t(state.selectedCount === 1 ? "detailsHint" : "selectOne")}</p>}
    {format ? <Formatting {...props}/> : markers ? <Markers {...props}/> : annotation ? <Annotations {...props}/>
      : state.selectedId && state.selectedCount === 1 ? <Details key={state.selectedId} {...props} openedImage={openedImage}/>
      : null}
  </aside>;
}

/** @param props - Active topics. @returns The same style fields and presets as the map engine. */
function Formatting(props: MindControls) {
  const {locked,state,t,run} = props;
  const values = useMindFormatting(props), fields = mindStyleSelectors(t);
  const {choices,selected} = mindStyleOptions(values);
  const disabled = locked || !state.selectedCount;
  /** @param patch - One style change or a reset. */
  function apply(patch:MindMapStylePatch|null) { if (!disabled) run(editor => editor.format(patch)); }
  /** @param field - Supported property. @returns A typed selector. */
  function selector(field:typeof fields[number]) {
    return <div key={field.key} className="qk-mind-editor__property"><span>{field.label}</span>
      <QuireSelect label={field.label} value={selected(field.key)} placeholder={t("mixed")} items={choices(field)}
        disabled={disabled} width="150px" onValueChange={value => { if (value) apply(mindStylePatch(field.key,value)); }}/>
    </div>;
  }
  return <>
    <div className="qk-mind-editor__formatting-fields">
      <section className="qk-mind-editor__themes" aria-label={t("wholeTheme")}>
        <strong>{t("wholeTheme")}</strong><p className="qk-mind-editor__outline-note">{t("themeHelp")}</p>
        <div className="qk-mind-editor__theme-grid">{mindMapThemes.map(theme =>
          <QuireButton key={theme.id} variant="outline" size="sm" disabled={locked}
            onClick={() => run(editor => applyMindEditorTheme(editor,theme.id))}>
            <span className="qk-mind-editor__theme-swatches" aria-hidden="true">{theme.colors.slice(0,4).map((background,index) =>
              <i key={index} style={{background}}/>)}</span>{t(themeKeys[theme.id])}
          </QuireButton>)}</div>
      </section>
      <p className="qk-mind-editor__outline-note">{mindStyleHint(state, t)}</p>
      {fields.slice(0,4).map(selector)}
      {mindStyleColorFields(values,t).map(field => <div key={field.key} className="qk-mind-editor__property"><span>{field.label}</span>
          <span className="qk-mind-editor__property-color"><small>{field.caption}</small>
            <QuireColorPicker label={field.label} value={field.color} disabled={disabled}
              showAlpha={false} resetLabel={t("resetColor")} resetActive={field.resetActive}
              onCommit={color => apply({[field.key]:color})} onReset={() => apply({[field.key]:null})}/>
          </span></div>)}
      <QuireButton variant="ghost" size="sm" disabled={disabled} onClick={() => apply({fill:"transparent"})}>{t("transparentFill")}</QuireButton>
      {fields.slice(4).map(selector)}
      <p className="qk-mind-editor__outline-note">{t("lineHelp")}</p>
      <QuireButton variant="outline" size="sm" disabled={disabled} onClick={() => apply(null)}>{t("clearFormat")}</QuireButton>
    </div>
  </>;
}
