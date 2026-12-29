import { useMemo, useSyncExternalStore } from "react";
import { classicHighlightPaletteRows, classicTextFields, createClassicTextPanel } from "@quirekit/classic-editor/shared";
import { EditorUIFontInput, EditorUIColorButton, EditorUISettingPopover, EditorUIUnderlineGallery, EditorUIUnderlineSample } from "@quirekit/editor-ui-react";
import { QuireColorPicker, QuireCombobox, QuireField, QuireIcon, QuireInspectorSection, QuireSelect,
  QuireToolbar, QuireToolbarToggle, useQuireKitLocale } from "@quirekit/ui-react";
import { Effects } from "./text/effects";
import { ScriptFont } from "./text/font";
import type { TextSection } from "./text/types";
import type { ClassicTextSettingsProps } from "./types";

/** @param props - Selection, commands and the color field to edit. @returns Current color name and palette with reset support. */
function Color({controller,fields,current,field}: TextSection & {field:"color"|"highlight"|"underlineColor"}) {
  const {message} = controller;
  const label = message(field);
  const highlight = field === "highlight";
  const underline = field === "underlineColor";
  const state = highlight ? {label:fields.highlightLabel,color:fields.highlight ?? "#FFFF00",reset:fields.highlight === null}
    : underline ? fields.underlineColor : fields.foreground;
  const set = highlight ? controller.setHighlight : underline ? controller.setUnderlineColor : controller.setColor;
  return <div className="qk-editor-setting-row qk-layout-row">
    <span>{label}</span>
    <span className="qk-editor-setting-row__value">{state.label}
      <QuireColorPicker label={label} value={state.color} resetLabel={message(highlight ? "noColor" : "automatic")} resetActive={state.reset}
        {...highlight && {colors:classicHighlightPaletteRows,showMore:false}} disabled={current.disabled || (underline && fields.underlineStyle === "none")}
        showAlpha={false} showEyedropper={false} onCommit={set} onReset={() => set(null)}/>
    </span>
  </div>;
}

/** @param props - Selection and commands. @returns Current underline and a popover with its styles and color. */
function Underline(props: TextSection) {
  const {controller,fields,current,locale} = props;
  const {underlineStyle:style,underlineColor:color} = fields;
  return <EditorUISettingPopover label={controller.message("underline")} text={fields.underlineLabel} disabled={current.disabled}
    swatch={style === "none" ? null : style && <EditorUIUnderlineSample value={style} viewBox="16 -2 24 24" {...!color.reset && {style:{color:color.color}}}/>}>
    <div className="qk-layout-form">
      <EditorUIUnderlineGallery locale={locale} {...style && {value:style}} disabled={current.disabled} onSelect={controller.setUnderline}/>
      <Color {...props} field="underlineColor"/>
    </div>
  </EditorUISettingPopover>;
}

/** @param props - Live Classic selection and optional controls supplied by the host. @returns The same font, drawing and spacing inspector in a native React tree. */
export function ClassicTextSettingsPanel({context, family, size, color, children, fontFamilies, mountedFamilies}: ClassicTextSettingsProps) {
  const language = useQuireKitLocale();
  const locale = (context.locale ?? language).startsWith("en") ? "en" : "zh-CN";
  const {editor} = context;
  const controller = useMemo(() => createClassicTextPanel(editor,() => locale),[editor,locale]);
  const current = useSyncExternalStore(controller.subscribe,controller.snapshot,controller.snapshot);
  const fields = useMemo(() => classicTextFields(controller,current,locale),[controller,current,locale]);
  const props = {locale,current,fields,controller} as const;
  const {message} = controller;
  const {disabled} = current;
  return <div className="qk-classic-text" aria-label={message("title")}>
    <QuireInspectorSection title={message("fonts")}>
      <div className="qk-classic-text__fields qk-layout-form">
        {family ? <EditorUIFontInput {...family} disabled={disabled || !!family.disabled}/>
          : (["eastAsia","latin"] as const).map(target => <ScriptFont key={target} label={message(target)} {...{editor,target,locale,disabled}}
            {...fontFamilies && {fontFamilies}} {...mountedFamilies && {mountedFamilies}}/>)}
        {size ? <EditorUIFontInput {...size} disabled={disabled || !!size.disabled}/>
          : <QuireField width="100%" label={message("size")} disabled={disabled}>
            {({controlProps}) => <QuireCombobox {...controlProps} label={message("size")} size="sm" width="100%" clearable={false}
              allowCustomValue showSearchIcon={false} value={current.size === null ? null : String(current.size)}
              placeholder={message("mixed")} items={fields.sizes} onValueChange={controller.setSize}/>}
          </QuireField>}
        {color ? <EditorUIColorButton {...color} disabled={disabled || !!color.disabled}/> : <Color {...props} field="color"/>}
        {editor.schema.marks.highlight && <Color {...props} field="highlight"/>}
        {editor.schema.marks.underline && <Underline {...props}/>}
        {typeof editor.commands.setEmphasisMark === "function" && <div className="qk-editor-setting-row qk-layout-row"><span>{message("emphasis")}</span>
          <QuireSelect label={message("emphasis")} size="sm" width="120px" disabled={disabled} value={fields.emphasis}
            placeholder={message("mixed")} items={fields.emphasisItems} onValueChange={controller.setEmphasis}/>
        </div>}
        <QuireToolbar label={message("formatting")} align="start" preserveFocus>
          {fields.formats.map(item => <QuireToolbarToggle key={item.key} label={item.label} disabled={disabled || item.disabled}
            pressed={item.pressed} onPressedChange={item.toggle}>
            {item.key === "doubleStrike" ? <span className="qk-classic-text__double-strike">ab</span> : <QuireIcon name={item.key}/>}
          </QuireToolbarToggle>)}
        </QuireToolbar>
      </div>
    </QuireInspectorSection>
    <Effects {...props}/>
    {children}
  </div>;
}
