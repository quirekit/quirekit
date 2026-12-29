import { useReducer } from "react";
import { mindMapAnnotationTopics } from "@quirekit/mind-map";
import { mindAnnotationColorName, mindAnnotationDefaultColor, mindAnnotationSwatches as swatches, mindEditorAnnotationKinds as kinds } from "@quirekit/mind-editor/controls";
import { QuireButton, QuireColorPalette, QuireColorPicker, QuireColorPickerRoot, QuireIcon, QuireInput } from "@quirekit/ui-react";
import type { MindControls } from "../types";

/** @param props - The canvas selection and the session's recoverable edits.
 * @returns A list of annotations or the selected annotation's caption and colors. */
export function Annotations({engine,state,t,locked,run}: MindControls) {
  const [, refresh] = useReducer(value => value + 1, 0);
  const entries = engine.getAnnotations();
  const selected = entries.find(item => item.id === state.selectedAnnotation?.id);
  if (!selected) return <>
    <p className="qk-mind-editor__outline-note">{t(entries.length ? "annotationPick" : "emptyAnnotations")}</p>
    <div className="qk-mind-editor__outline-scroll">
      <ul className="qk-mind-editor__results">
        {entries.map(item => <li key={item.id}>
          <QuireButton variant="ghost" color="neutral" className="qk-mind-editor__annotation-entry"
            disabled={state.busy || state.composing} leading={<QuireIcon name={kinds[item.kind].icon}/>}
            trailing={<small>{t(kinds[item.kind].label)}</small>} onClick={() => run(async editor => {
              await editor.reveal(mindMapAnnotationTopics(item)[0]!,false);
              editor.selectAnnotation(item.id);
              editor.focus();
            })}>
            <span className="qk-mind-editor__annotation-text">{item.text || t("untitled")}</span>
          </QuireButton>
        </li>)}
      </ul>
    </div>
  </>;
  // The draft remains the only editable copy, even when a blur and a color click share a frame.
  const current = engine.drafts.readAnnotation(selected.id) ?? selected;
  const {color, ...base} = current;
  const disabled = locked || state.composing;
  /** Settles a typed caption as one history step, never once per key. */
  function commitText() {
    if (!disabled && current.text !== selected?.text) run(editor => editor.drafts.settled());
  }
  /** @param value - Hex color or the theme default. */
  function pick(value?: string) {
    if (disabled) return;
    engine.drafts.annotation(value ? {...base, color:value.toLowerCase()} : base);
    refresh();
    run(editor => editor.drafts.settled());
  }
  return <div className="qk-mind-editor__formatting-fields">
    <label className="qk-mind-editor__annotation-field"><span>{t("annotationText")}</span>
      <QuireInput value={current.text} aria-label={t("annotationText")} placeholder={t("untitled")} maxLength={160}
        disabled={disabled} width="100%" onValueChange={text => {engine.drafts.annotation({...current,text});refresh();}}
        onBlur={commitText} onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing && event.keyCode !== 229) {
            event.preventDefault(); commitText();
          }
        }}/>
    </label>
    <div className="qk-mind-editor__annotation-field"><span>{t("color")}</span>
      <div className="qk-mind-editor__swatches" role="group" aria-label={t("annotationColor")}>
        <QuireButton size="xs" variant="text" aria-pressed={!color} disabled={disabled} onClick={() => pick()}>{t("colorDefault")}</QuireButton>
        <QuireColorPickerRoot inline open value={color ?? mindAnnotationDefaultColor} disabled={disabled}>
          <QuireColorPalette swatchesOnly colors={[swatches]} resetActive={!color} closeOnCommit={false} onCommit={pick}
            swatchLabel={value => mindAnnotationColorName(value,t)}/>
        </QuireColorPickerRoot>
        <QuireColorPicker label={t("customColor")} value={color ?? mindAnnotationDefaultColor} showAlpha={false} disabled={disabled}
          resetLabel={t("resetBlue")} resetActive={!color} onCommit={pick} onReset={() => pick()}/>
      </div>
    </div>
    <QuireButton size="sm" variant="ghost" color="danger" className="qk-mind-editor__annotation-delete"
      disabled={disabled} leading={<QuireIcon name="trash"/>} onClick={() => run(editor => editor.removeAnnotation(selected.id))}>
      {t("removeAnnotation")}
    </QuireButton>
  </div>;
}
