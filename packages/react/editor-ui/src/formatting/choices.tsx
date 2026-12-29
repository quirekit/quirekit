import type { CSSProperties } from "react";
import { editorLineSpacingMultiples, editorLineSpacingItems, editorLineSpacingHints, editorSymbolGroups, editorUnderlineGallery, editorUnderlineSample } from "@quirekit/editor-ui/formatting";
import { QuireCommandList, QuireIconButton, QuireListbox, useQuireKitLocale } from "@quirekit/ui-react";
import type { EditorChoiceProps, EditorSymbolPickerProps, EditorUnderline, LineSpacing } from "./types";

/** @param props - Selected line height. @returns Locale-aware menu for exact native multiples. */
export function EditorLineSpacingList({ value, onSelect, disabled, label, moreLabel, onMore }:
  Omit<EditorChoiceProps<LineSpacing>,"value"> & {value?:number;label?:string; moreLabel?:string; onMore?:()=>void}) {
  const en = useQuireKitLocale().startsWith("en");
  const hints = editorLineSpacingHints(typeof navigator === "undefined" ? "" : navigator.platform);
  return <QuireCommandList label={label ?? (en ? "Line spacing" : "行距")}
    items={editorLineSpacingItems(value, onMore ? moreLabel ?? (en ? "More…" : "其他…") : undefined,disabled)}
    renderTrailing={({item}) => hints[item.key]}
    onSelect={next => {
      if (disabled) return;
      if (next === "more") return onMore?.();
      const chosen = editorLineSpacingMultiples.find(n => String(n) === next);
      if (chosen !== undefined) onSelect(chosen);
    }} />;
}

/** @param props - Style, the part of the sample to show and its color. @returns Shared vector preview with the text alternative on its enclosing option. */
export function EditorUIUnderlineSample({ value, viewBox = "0 0 72 20", style }: { value: string; viewBox?: string; style?: CSSProperties }) {
  const sample = editorUnderlineSample(value);
  return <svg viewBox={viewBox} style={style} className="qk-editor-underline-sample" aria-hidden="true">
    {!sample.lines.length && <text x="36" y="14" textAnchor="middle" fill="currentColor" fontSize="12">—</text>}
    {sample.lines.map(y => <path key={y} transform={"translate(0, " + y + ")"} fill="none" stroke="currentColor"
      vectorEffect="non-scaling-stroke" strokeWidth={sample.width} d={sample.path} strokeDasharray={sample.dash}/>)}
  </svg>;
}

/** @param props - Supported underline tokens. @returns A keyboard-accessible four-column style gallery. */
export function EditorUIUnderlineGallery({ value, onSelect, disabled, styles, locale }:
  EditorChoiceProps<EditorUnderline> & { styles?: readonly EditorUnderline[]; locale?: string }) {
  const language = useQuireKitLocale();
  const gallery = editorUnderlineGallery(locale ?? (language.startsWith("en") ? "en" : "zh-CN"), styles);
  return <QuireListbox {...gallery} hideLabel value={value ? [value] : []} disabled={!!disabled}
    layout="grid" columnCount={4} contentClass="qk-editor-underline-gallery"
    renderItem={({item}) => <span className="qk-editor-underline-gallery__choice" title={item.label}>
      <EditorUIUnderlineSample value={item.value}/>
    </span>}
    onSelect={next => {
      const chosen = gallery.items.find(item => item.value === next);
      if (chosen && !disabled) onSelect(chosen.value);
    }}/>;
}

/** @param props - Selection owner. @returns Grouped symbol palette with touch-size cells. */
export function EditorSymbolPicker({ label, locale, groups = editorSymbolGroups, disabled, error, onClose, onSelect }: EditorSymbolPickerProps) {
  const language = useQuireKitLocale();
  const active = locale ?? (language.startsWith("en") ? "en" : "zh-CN");
  return <section className="qk-editor-symbol-picker qk-layout-stack" role={label ? "dialog" : "group"}
    aria-label={label ?? (active === "en" ? "Symbols" : "符号")} onKeyDown={event => {
      if (event.key !== "Escape" || !onClose) return;
      event.stopPropagation();
      event.preventDefault();
      onClose();
    }}>
    {groups.map(group => <div key={group.id} className="qk-editor-symbol-group qk-layout-field-tight">
      <h3>{group.label[active]}</h3>
      <div className="qk-editor-symbol-grid">
        {group.symbols.map(symbol => <QuireIconButton key={symbol} className="qk-editor-symbol-cell"
          disabled={!!disabled} label={symbol} onPointerDown={event => event.preventDefault()} onClick={() => onSelect(symbol)}>
          <span className="qk-editor-symbol-glyph">{symbol}</span>
        </QuireIconButton>)}
      </div>
    </div>)}
    {error && <p role="alert" className="qk-editor-symbol-picker-error">{error}</p>}
  </section>;
}
