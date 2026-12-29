import { QuireCombobox, QuireField, QuireSelect, QuireToolbarField } from "@quirekit/ui-react";
import { projectFontSizeField, resolveEditorFontSizeSelection } from "@quirekit/editor-ui/formatting";
import type { EditorUIFontInputProps, EditorUIFontOption, EditorUIFontFieldProps, EditorUIFontSizeFieldProps, EditorUIStyleFieldProps } from "./types";

/** @param item - Current font choice. @returns Family preview and resource feedback. */
function preview(item: EditorUIFontOption) {
  const style = item.family ? { fontFamily: item.family } : undefined;
  return item.availabilityMessage ? <span className="qk-layout-column qk-layout-grow">
    <span className="qk-layout-truncate" style={style} title={item.label}>{item.label}</span>
    <small className="qk-layout-truncate qk-layout-muted" title={item.availabilityMessage}>{item.availabilityMessage}</small>
  </span> : <span style={style}>{item.label}</span>;
}

/** @param props - Resource list and current font. @returns Inspector field. */
export function EditorUIFontInput({ options, busy = false, disabled = false, label, onSelect, ...rest }: EditorUIFontInputProps) {
  return <QuireField label={label} disabled={disabled} width="100%">{({ controlProps }) =>
    <QuireCombobox {...rest} {...controlProps} label="" items={options} width="100%" border="subtle" disabled={disabled} clearable={false}
      loading={busy} readOnly={busy} renderItem={preview} onValueChange={value => onSelect?.(value)} />}</QuireField>;
}

/** @param props - Toolbar slot state and document choices. @returns Fixed-width font control. */
export function EditorUIFontField({ options, kind, scope, label, busy = false, controlClass, emptyLabel,
  formatState, onSelect, width: preferred, ...rest }: EditorUIFontFieldProps) {
  const width = scope.item.span === undefined ? preferred ?? (kind === "size" ? "72px" : "180px") : "100%";
  const name = options.find(option => option.value === rest.value)?.label ?? rest.placeholder;
  return <QuireToolbarField label={label} expanded={scope.expanded} width={width}
    tooltip={kind === "family" && name ? label + " · " + name : false}>
    {({ size }) => <QuireCombobox {...scope.item.attributes} {...rest} {...controlClass ? { className: controlClass } : {}}
      label={label} data-format-state={formatState} size={size} open={scope.expanded} onOpenChange={scope.setExpanded} items={options} width={width}
      disabled={scope.disabled || busy} loading={busy} onValueChange={value => onSelect?.(value)}
      contentWidth={kind === "size" ? "152px" : "240px"} showSearchIcon={false} clearable={false}
      renderItem={preview} empty={emptyLabel} />}
  </QuireToolbarField>;
}

/** @param props - Host unit projection. @returns Localized font size picker including typed custom values. */
export function EditorUIFontSizeField({ points, locale, onSelect, ...rest }: EditorUIFontSizeFieldProps) {
  return <EditorUIFontField {...rest} {...projectFontSizeField(locale, points)} kind="size" allowCustomValue
    onSelect={value => {
      const next = resolveEditorFontSizeSelection(value ?? null);
      if (next !== null) onSelect(next);
    }} />;
}

/** @param props - Style choices and selection. @returns Compact body/heading picker. */
export function EditorUIStyleField({ scope, onSelect, ...rest }: EditorUIStyleFieldProps) {
  return <QuireToolbarField label={scope.item.label} disabled={scope.disabled} expanded={scope.expanded} width="80px">
    {({ size }) => <QuireSelect {...rest} width="100%" contentWidth="max-content" size={size} label={scope.item.label}
      disabled={scope.disabled} open={scope.expanded} onOpenChange={scope.setExpanded} onValueChange={onSelect} />}
  </QuireToolbarField>;
}

/** @param props - Canonical option ids and localized labels. @returns A selection restricted to known values. */
export function EditorUIOptionField<T extends string>({label, items, value, change, disabled}: {
  label:string; items:readonly {value:T; label:string}[]; value:string; change:(next:T)=>void; disabled?:boolean;
}) {
  return <QuireField label={label} width="100%">{({controlProps}) =>
    <QuireSelect {...controlProps} label={label} width="100%" size="sm" items={items} value={value}
      disabled={!!disabled} onValueChange={key => {
        const option = items.find(item => item.value === key);
        if (option) change(option.value);
      }}/>}</QuireField>;
}
