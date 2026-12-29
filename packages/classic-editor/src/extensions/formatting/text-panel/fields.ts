import type { ClassicEditorLocale } from "@classic/types";
import { underlineStyles } from "@quirekit/extension-underline";
import { resolveClassicHighlightHex } from "@classic/extensions/typography/highlight-palette";
import { highlightColorName } from "./copy";
import { hasTextEffectCommand } from "./effects/commands";
import { textEffects } from "./effects/projection";
import type { createClassicTextPanel } from "./session";
import type { projectClassicTextPanel } from "./projection";

const sizes = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72]
  .map(points => ({ value:String(points), label:String(points) }));
const toggles = [
  ["bold","toggleBold"],["italic","toggleItalic"],["strike","toggleStrike"],["doubleStrike","toggleDoubleStrike"],
  ["superscript","toggleSuperscript"],["subscript","toggleSubscript"]
] as const;

/**
 * @param controller - Command owner for this editor.
 * @param selection - Retained field projection for the current selection.
 * @param locale - Current UI language.
 * @returns Native command availability, text indicators and menu items for both framework renderers.
 */
export function classicTextFields(controller: ReturnType<typeof createClassicTextPanel>,
  selection: ReturnType<typeof projectClassicTextPanel>, locale: ClassicEditorLocale) {
  const {editor,message,run} = controller;
  const {value} = selection;
  const formats = toggles.map(([key,command]) => {
    const state = value(key);
    return { key, label:message(key), disabled:typeof editor.commands[command] !== "function",
      pressed:state === undefined || state === "mixed" ? "mixed" as const : state === true,
      toggle:() => run(() => editor.commands[command]()) };
  });
  const underline = value("underline","underlineType","none");
  const style = underlineStyles.find(item => item === underline);
  const emphasisItems = (["none","underDot","dot","circle","comma"] as const).map(item => ({value:item,label:message(item)}));
  const emphasis = value("textStyle","emphasisMark","none");
  /** @param mark - Color field owner. @returns RGB fallback and automatic/mixed display state. */
  function color(mark:"textStyle"|"underline") {
    const current = value(mark,"color");
    return {
      color:typeof current === "string" ? current : "#000000", reset:current === null,
      label:current === undefined ? message("mixed") : current === null ? message("automatic") : String(current)
    };
  }
  const token = value("highlight","color");
  const highlight = token === undefined ? undefined : resolveClassicHighlightHex(token);
  const highlightLabel = token === undefined ? message("mixed") : highlight === null ? message("none") : highlightColorName(locale,String(token));
  const effects = textEffects.map(key => ({key,label:message(key),disabled:!hasTextEffectCommand(editor,key),
    checked:selection.effects[key] ?? "indeterminate" as const}));
  const capitals = (["allCaps","smallCaps"] as const).map(key => {
    const state = value("textStyle",key,false);
    return {key,label:message(key),checked:state === undefined ? "indeterminate" as const : state === true};
  });
  const pt = [{ value:"pt",label:locale === "zh-CN" ? "磅" : "pt" }];
  const dimensions = [
    ...(typeof editor.commands.setTextScale === "function" ? [{
      key:"scale", label:message("scale"), description:message("scaleDescription"), value:selection.scale,
      control:{unit:"percent",units:[{value:"percent",label:"%"}], min:1, max:600, precision:0, step:1},
      commit:(n:number) => controller.setScale(n),
      restore:typeof editor.commands.unsetTextScale !== "function" ? null
        : {label:message("restoreScale"),apply:() => controller.setScale(null)}
    }] : []),
    ...(typeof editor.commands.setTextPosition === "function" ? [{
      key:"position", label:message("position"),description:message("positionDescription"), value:selection.position,
      control:{unit:"pt",units:pt,min:-1584,max:1584,precision:1,step:0.5},
      commit:(n:number) => controller.setPosition(Math.round(n * 2) / 2),
      restore:typeof editor.commands.unsetTextPosition !== "function" ? null
        : {label:message("restorePosition"),apply:() => controller.setPosition(null)}
    }] : []),
    { key:"spacing",label:message("spacing"),description:"",value:selection.spacing,
      control:{unit:"pt",units:pt,step:0.1},commit:(n:number) => controller.setSpacing(String(n)),restore:null }
  ];
  return { formats, sizes, effects, capitals, highlight, highlightLabel, dimensions,
    foreground:color("textStyle"), underlineColor:color("underline"),
    underlineStyle:style, underlineLabel:message(style ?? "mixed"),
    emphasisItems, emphasis:typeof emphasis === "string" ? emphasis : "" };
}
