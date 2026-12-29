import { QuireButton, QuireCheckbox, QuireColorPicker, QuireField, QuireIcon, QuireIconButton,
  QuireInputNumber, QuirePresetGallery, QuireSelect, QuireSpace, QuireTooltipRoot,
  QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";
import {
  editorUITableSplitFields, editorUITableStyleDrawing, type EditorUITableStylePreview as Sample
} from "@quirekit/editor-ui/controls";
import type { SplitProps, BordersProps, StylesProps } from "./types";

/** @param props - Exact selection and local draft. @returns One atomic split request. */
export function EditorUITableSplitPanel(props: SplitProps) {
  const model = editorUITableSplitFields(props.label);
  const blocked = !props.available || !!props.disabled;
  return <QuireSpace orientation="vertical" gap="inline" className="qk-editor-table-split" data-table-split=""
    onKeyDown={event => {
      if (event.key !== "Enter" || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
      event.preventDefault();
      if (!blocked) props.onApply();
    }}>
    {model.fields.map(field =>
      <QuireField key={field.key} label={field.caption} width="100%">{({controlProps}) =>
        <QuireInputNumber {...controlProps} {...model.limits} label={field.label} disabled={!!props.disabled}
          value={props[field.key]} onValueChange={field.key === "rows" ? props.onRowsChange : props.onColumnsChange} />}
      </QuireField>)}
    <p>{model.hint}</p>
    {props.feedback && <p role="status">{props.feedback}</p>}
    <QuireButton disabled={blocked} onClick={props.onApply}>{model.apply}</QuireButton>
  </QuireSpace>;
}

/** @param props - Available table edges and current pen. @returns Shared topology and border controls. */
export function EditorUITableBorderPanel(props: BordersProps) {
  const l = props.labels;
  return <div className="qk-editor-ui-table-borders qk-layout-field" data-table-borders="">
    <div role="group" aria-label={props.label} className="qk-editor-ui-table-border-grid qk-layout-field-tight">
      {props.items.map(item => <QuireTooltipRoot key={item.value}>
        <QuireTooltipTrigger asChild>
          <QuireIconButton label={item.label} disabled={props.widthInvalid || !!item.disabled} onClick={() => props.onSelect(item.value)}>
            {item.icon ? <QuireIcon name={item.icon}/> : item.label}
          </QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent content={item.disabled && item.reason ? item.label + "：" + item.reason : item.label}/>
      </QuireTooltipRoot>)}
    </div>
    <span className="qk-editor-ui-table-border-heading">{l.heading}</span>
    <div className="qk-editor-ui-table-border-pen qk-layout-field">
      <QuireField label={l.style} width="100%">{({controlProps}) =>
        <QuireSelect {...controlProps} label={l.styleControl} items={props.styles} width="100%" value={props.styleValue}
          disabled={!!props.styleDisabled} portalled={false} onValueChange={next => { if (next != null) props.onStyle(next); }} />}
      </QuireField>
      <QuireField label={l.points} invalid={props.widthInvalid} errorText={l.widthError} width="100%">{({controlProps}) =>
        <QuireInputNumber {...controlProps} label={l.width} width="100%" min={0.25} step={0.25} max={12} clampValueOnBlur={false}
          disabled={!!props.widthDisabled} value={props.widthValue} onValueChange={props.onWidth}
          onFocusChange={details => { if (!details.focused) props.onFlushWidth(); }}
          onValueCommit={props.onFlushWidth} />}
      </QuireField>
      <QuireField label={l.color} width="100%">
        <QuireColorPicker label={l.colorControl} value={props.colorValue} resetActive={!!props.colorResetActive}
          showAlpha={false} {...props.portalTarget && {portalTarget:props.portalTarget}}
          contentAttributes={props.contentAttributes ?? {}} disabled={!!props.colorDisabled} resetLabel={l.colorReset}
          onValueChange={props.onColor} onCommit={props.onColor} onReset={() => props.onColor(null)} />
      </QuireField>
    </div>
    <p className="qk-editor-ui-table-border-hint qk-layout-caption">{l.hint}</p>
  </div>;
}

/** @param props - Bounded sample data. @returns A thumbnail with the same collapsed edges as the document. */
export function EditorUITableStylePreview({preview,label}: {preview:Sample;label:string}) {
  const {width,height,cells,segments} = editorUITableStyleDrawing(preview);
  return <svg viewBox="-2 -2 124 76" width="100%" height="100%" role="img" aria-label={label} focusable="false" className="qk-table-style-preview">
    {cells.map(cell => cell.fill !== null && <rect key={"fill-"+cell.key} x={cell.x} y={cell.y} width={width} height={height} fill={cell.fill}/>)}
    {cells.map(cell => <path key={"text-"+cell.key} d={cell.d} stroke="var(--qk-color-border-strong)" strokeWidth={cell.strokeWidth} strokeLinecap="round"/>)}
    {segments.map(edge => <path key={edge.key} d={edge.d} stroke={edge.color} strokeWidth={edge.width} fill="none" data-table-preview-edge=""/>)}
  </svg>;
}

/** @param props - Product capabilities and style catalog. @returns Conditional regions and formatting preference. */
export function EditorUITableStylePanel(props: StylesProps) {
  const samples = new Map(props.items.map(item => [item.value,item.preview]));
  const choices = props.items.map(item => ({ ...item, disabled: Boolean(props.disabled || item.disabled) }));
  return <QuireSpace orientation="vertical" gap="surfaceCompact" className="qk-editor-table-styles" data-table-styles="">
    <QuirePresetGallery items={choices} label={props.label} hideLabel maxColumns={3} minItemWidth="96px" value={props.value}
      onSelect={props.onSelect} renderPreview={({item}) => {
        const preview = samples.get(item.value);
        return preview && <EditorUITableStylePreview label={item.label} preview={preview} />;
      }} />
    <span className="qk-editor-table-styles__heading">{props.optionsLabel}</span>
    <div className="qk-editor-table-styles__look qk-layout-field">
      {props.options.map(item => <QuireCheckbox key={item.value} label={item.label} checked={item.checked} disabled={!!props.disabled}
        onCheckedChange={checked => props.onOption(item.value,checked === true)} />)}
    </div>
    <QuireCheckbox label={props.keepFormattingLabel} disabled={!!props.disabled} checked={props.keepFormatting}
      onCheckedChange={checked => props.onKeepFormatting(checked === true)} />
  </QuireSpace>;
}
