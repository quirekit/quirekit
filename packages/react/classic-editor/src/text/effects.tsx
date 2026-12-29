import { Fragment } from "react";
import { classicTextGridLabels, wordArtFillKinds, writeWordArtFill, writeWordArtOutline } from "@quirekit/classic-editor/shared";
import { PaintFillSettings, PaintOutlineSettings, PaintShadowSettings } from "@quirekit/editor-ui-react";
import { QuireButton, QuireCheckbox, QuireField, QuireInputNumberUnit, QuireInspectorSection, QuireSpace } from "@quirekit/ui-react";
import type { TextSection } from "./types";

/** @param props - Selection and effect controls. @returns Fill, outline and shadow, each changed on its own. */
function WordArt({controller:{message,changeWordArt},current,locale}:TextSection) {
  const {disabled,wordArt} = current;
  return <QuireInspectorSection title={message("wordArt")}><div className="qk-layout-form">
    <PaintFillSettings locale={locale} value={wordArt.fill} options={{kinds:wordArtFillKinds,theme:current.themeAccents}} disabled={disabled}
      onChange={fill => changeWordArt({fill:writeWordArtFill(fill)})}/>
    <PaintOutlineSettings locale={locale} value={wordArt.outline} disabled={disabled} onChange={outline => changeWordArt({outline:writeWordArtOutline(outline)})}/>
    <PaintShadowSettings locale={locale} value={wordArt.shadow} disabled={disabled} onChange={shadow => changeWordArt({shadow})}/>
  </div></QuireInspectorSection>;
}

/** @param props - Effective character grid state and direct override. @returns Grid participation and restore actions. */
function CharacterGrid({controller,current,locale}:TextSection) {
  const labels = classicTextGridLabels(locale);
  const {characterGrid} = current;
  const disabled = current.disabled || !controller.canSetCharacterGrid(characterGrid !== true);
  return <QuireInspectorSection title={labels.title}>
    <QuireSpace orientation="vertical" gap="inline" block>
      <QuireCheckbox label={labels.label} description={labels.description} checked={characterGrid ?? "indeterminate"}
        disabled={disabled} onCheckedChange={next => controller.setCharacterGrid(next === true)}/>
      <QuireButton size="sm" variant="ghost" disabled={disabled || current.value("textStyle","characterGrid") === null}
        onClick={() => controller.setCharacterGrid(null)}>{labels.restore}</QuireButton>
    </QuireSpace>
  </QuireInspectorSection>;
}

/** @param props - Mounted formatting panel state. @returns All effects supported by the installed document extensions. */
export function Effects(props:TextSection) {
  const {controller,fields,current} = props;
  const {editor,message} = controller;
  const {disabled,hidden} = current;
  const attrs = editor.schema.marks.textStyle?.spec.attrs;
  return <>
    {attrs?.textEffect && <WordArt {...props}/>}
    <QuireInspectorSection title={message("effects")}>
      <div className="qk-classic-text__fields qk-layout-form">
        <div className="qk-classic-text__effects qk-layout-form">
          {fields.effects.map(item => <QuireCheckbox key={item.key} label={item.label} disabled={disabled || item.disabled}
            checked={item.checked} onCheckedChange={next => controller.setEffect(item.key,next === true)}/>)}
        </div>
        {fields.capitals.map(item => <QuireCheckbox key={item.key} label={item.label} disabled={disabled}
          checked={item.checked} onCheckedChange={next => controller.setCase(item.key,next === true)}/>)}
        {typeof editor.commands.setHiddenText === "function" && <QuireCheckbox label={message("hidden")}
          description={message("hiddenDescription")} disabled={disabled} checked={hidden ?? "indeterminate"}
          onCheckedChange={next => controller.setHidden(next === true)}/>}
        {fields.dimensions.map(field => <Fragment key={field.key}>
          <QuireField width="100%" label={field.label} description={field.description} disabled={disabled}
            mixed={field.value === null} mixedText={message("mixed")}>
            {({controlProps}) => <QuireInputNumberUnit {...controlProps} {...field.control} label={field.label}
              unitLabel={message("unit")} value={field.value} onValueChange={next => next !== null && field.commit(next)}/>}
          </QuireField>
          {field.restore && <QuireButton size="sm" variant="ghost" disabled={disabled} onClick={field.restore.apply}>
            {field.restore.label}
          </QuireButton>}
        </Fragment>)}
      </div>
    </QuireInspectorSection>
    {attrs?.characterGrid && <CharacterGrid {...props}/>}
  </>;
}
