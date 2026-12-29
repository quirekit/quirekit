import type { SourceBlockControls } from "@quirekit/msfe-core";
import { QuireMenuSeparator, QuireToolbar, QuireMenuSubmenu, QuireToggleGroup, QuireIcon } from "@quirekit/ui-react";
import { applyMdBlockColor, blockFormatRows, blockLabels, convertMdBlockFromMenu, mdBlockHighlight, mdBlockPalette } from "@quirekit/md-editor/controls";
import { useMdControls } from "../../controls/context";

/** @param props - Pinned block and task presentation. @returns Format rows and optional highlight color controls. */
export function BlockAppearance({controls,mobile,close}: {controls:SourceBlockControls; mobile:boolean; close():void}) {
  const { locale } = useMdControls();
  const rows = blockFormatRows(controls,locale), text = blockLabels(locale), current = mdBlockHighlight(controls);
  const palette = mdBlockPalette(locale);
  /** @param field - Highlight attribute. @param value - Chosen swatch. */
  function change(field: "text" | "color", value?:string):void {
    if (value && applyMdBlockColor(controls,field,value)) close();
  }
  const colors = current && <div className="md-highlight-colors qk-layout-field" data-qk-prose-highlight-colors="" onKeyDown={event => event.stopPropagation()}>
    <p className="md-highlight-colors__title qk-layout-caption">{text.surface}</p>
    <QuireToggleGroup label={text.surface} items={palette.surfaces} value={[current.color]} deselectable={false} columns={6} size="sm"
      onValueChange={values => change("color",values[0])} renderItem={item =>
        <span className="qk-prose-highlight-swatch md-highlight-colors__surface" data-qk-prose-highlight={item.value}/>}/>
    <p className="md-highlight-colors__title qk-layout-caption">{text.ink}</p>
    <QuireToggleGroup label={text.ink} items={palette.inks} value={[current.text ?? "default"]} deselectable={false} columns={7} size="sm"
      onValueChange={values => change("text",values[0])} renderItem={item =>
        <span className="qk-prose-highlight-swatch md-highlight-colors__ink" data-qk-prose-highlight-text={item.value === "default" ? undefined : item.value}>A</span>}/>
  </div>;
  return <>
    {!!rows.length && <QuireToolbar label={text.format} rows={rows} variant="plain" overflow="visible" align="start" preserveFocus
      className="md-block-format" onExecute={event => { if (convertMdBlockFromMenu(controls,event.value)) close(); }}/>}
    {!!rows.length && !mobile && <QuireMenuSeparator/>}
    {colors && (mobile ? colors : <QuireMenuSubmenu width="auto" trigger={text.colors}
      leading={<QuireIcon name="fillColor"/>}>{colors}</QuireMenuSubmenu>)}
  </>;
}
