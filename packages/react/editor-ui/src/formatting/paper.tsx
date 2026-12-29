import { QuireButton, QuireColorPicker, QuireField, QuireInputNumber, QuirePresetGallery, QuireSelect, QuireToolbarSheetActions } from "@quirekit/ui-react";
import type { DocumentGridProps, PageBackgroundProps, PaperProps } from "./types";

/** @param props - CSS order of paper insets. @returns Preset sample with a visible page rim. */
export function EditorUIMarginPreview({insets,className}: {className?:string; insets:readonly [number, number] | readonly [number, number, number, number]}) {
  return <span className={["qk-editor-margin-preview",className].filter(Boolean).join(" ")} aria-hidden style={{padding:insets.map(v => Math.max(3,v)+"px").join(" ")}} />;
}

/** @param props - Page presets and draft dimensions. @returns Preset picker and exact custom measurements. */
export function EditorUIPaperPanel(props: PaperProps) {
  const sizes = new Map(props.items.map(p => [p.value,p]));
  const disabled = !!props.disabled || !!props.customDisabled;
  const fields = (["width","height"] as const).map(key => {
    const label = key === "width" ? props.widthLabel : props.heightLabel;
    return <QuireField key={key} label={label} meta="cm">{({controlProps}) =>
      <QuireInputNumber {...controlProps} label={label} min={1} max={200} size="sm" step={0.1} width="100%" disabled={disabled}
        formatOptions={{maximumFractionDigits:2}} value={Number.isFinite(props.draft[key]) ? String(props.draft[key]) : ""}
        onValueChange={(_,details) => props.onChange(key,details.valueAsNumber)} />}</QuireField>;
  });
  return <section className={props.formClass ? "qk-layout-list-panel" : "qk-layout-stack"}>
    {props.header}
    <QuirePresetGallery label={props.label} items={props.items} value={props.active} disabled={!!props.disabled}
      minItemWidth="112px" maxColumns={2} {...!props.formClass && {maxHeight:"min(34dvh, 288px)"}}
      onSelect={props.onSelect} renderPreview={({item}) => {
        const size = sizes.get(item.value)!;
        const scale = 56/Math.max(size.width,size.height,1);
        return <span className="qk-layout-paper-preview" style={{width:Math.round(size.width*scale),height:Math.round(size.height*scale)}} />;
      }} />
    <section className={props.formClass ?? "qk-layout-stack"}>
      {props.formClass ? <h4>{props.heading}</h4> : <strong>{props.heading}</strong>}
      {props.formClass ? fields : <div className="qk-layout-pair">{fields}</div>}
      <footer className={props.formClass ? undefined : "qk-editor-form-actions"}>
        {props.footer}
        <QuireToolbarSheetActions>
          <QuireButton size="sm" disabled={disabled || !props.canApply} color="primary" variant="solid" onClick={props.onApply}>{props.applyLabel}</QuireButton>
        </QuireToolbarSheetActions>
      </footer>
    </section>
    {props.status}
  </section>;
}

/** @param props - Current page color and separate custom draft. @returns Palette with an explicit clear command. */
export function EditorUIPageBackground(props: PageBackgroundProps) {
  return <div className={props.className ?? "qk-editor-page-background"}>
    <QuirePresetGallery label={props.label} items={props.items} maxColumns={4} minItemWidth={props.compact ? "48px" : props.className ? "56px" : "72px"}
      hideLabel={!!props.compact} presentation={props.compact ? "icons" : "cards"} value={props.current} onSelect={props.onSelect}
      renderPreview={({item}) => <span className="qk-editor-background-swatch" style={{backgroundColor:item.value}} />} />
    <QuireButton variant="ghost" size="sm" onClick={() => props.onSelect(null)}>{props.clearLabel}</QuireButton>
    <section className="qk-editor-background-custom">
      <strong>{props.customLabel}</strong>
      <QuireColorPicker size="sm" label={props.customLabel} value={props.draft} showAlpha={false} allowReset={false}
        inputFormats={["hex"]} onValueChange={props.onDraftChange} />
      <QuireButton size="sm" color="primary" variant="solid" onClick={props.onApply}>{props.applyLabel}</QuireButton>
    </section>
  </div>;
}

/** @param props - Model-validated character and line grid settings. @returns Section or document grid editor. */
export function EditorUIDocumentGrid(props: DocumentGridProps) {
  const {labels} = props;
  const menu = {size:"sm",layerOffset:1,...props.contentProps && {contentProps:props.contentProps}} as const;
  return <div className={["qk-editor-grid-form",props.className].filter(Boolean).join(" ")}>
    <QuireField label={labels.mode} width="100%">{({controlProps}) =>
      <QuireSelect {...controlProps} {...menu} label={labels.mode} value={props.mode} items={props.modes} width="100%"
        onValueChange={key => {if (key) props.onMode(key);}} />}</QuireField>
    {(["lines","characters"] as const).map(key => {
      if (key === "lines" ? props.mode === "none" : !props.characterGrid) return null;
      const label = key === "lines" ? labels.rows : labels.characters;
      return <QuireField key={key} label={label}>{({controlProps}) => <QuireInputNumber {...controlProps} label={label}
        min={1} size="sm" max={100} step={1} width="100%" clampValueOnBlur={false} value={String(props[key] ?? "")}
        onValueChange={(_,d) => props.onCount(key, Number.isFinite(d.valueAsNumber) ? d.valueAsNumber : null)} />}</QuireField>;
    })}
    {props.scopes && labels.scope && <QuireField label={labels.scope} width="100%">{({controlProps}) =>
      <QuireSelect {...controlProps} {...menu} label={labels.scope!} value={props.scope} items={props.scopes!} width="100%"
        onValueChange={key => { if (key === "document" || key === "section") props.onScopeChange?.(key); }} />}</QuireField>}
    {props.scope === "document" && <p className="qk-layout-note">{labels.all}</p>}
    {props.characterGrid && <p className="qk-layout-note">{labels.description}</p>}
    {props.unsupported ? <p className="qk-layout-note" role="status">{labels.columns}</p> : props.error && <p className="qk-layout-note" role="alert">{labels.error}</p>}
    <footer className="qk-editor-form-actions">
      <QuireToolbarSheetActions>{sheet => <>
        {!sheet && <QuireButton size="sm" variant="ghost" onClick={props.onCancel}>{labels.cancel}</QuireButton>}
        <QuireButton size="sm" color="primary" variant="solid" disabled={!props.valid} onClick={props.onApply}>{labels.apply}</QuireButton>
      </>}</QuireToolbarSheetActions>
    </footer>
  </div>;
}
