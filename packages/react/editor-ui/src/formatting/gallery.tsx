import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireButton, QuireListbox, QuirePresetGallery, QuireIcon, QuireSpace, QuireTabs, useQuireKitLocale } from "@quirekit/ui-react";
import { horizontalRulePresets } from "@quirekit/extension-authoring";
import type { DrawingPresetName } from "@quirekit/drawing-geometry";
import { createDrawingShapePreview, createShapeGalleryHighlight, projectShapeGallery, shapeGalleryLayout } from "@quirekit/editor-ui/controls";
import { indexListPresets, projectListPreview, type EditorListPreviewLine } from "@quirekit/editor-ui/formatting";
import type { EditorListGalleryProps, RuleGalleryProps, ShapeGalleryProps } from "./types";

/** @param props - Resolved text markers. @returns Compact illustration without measuring document content. */
export function EditorListPreview({lines,label}: {lines:readonly EditorListPreviewLine[]; label:string}) {
  return <svg viewBox="0 0 120 90" width="100%" height="100%" role="img" aria-label={label} focusable="false">
    {projectListPreview(lines).map(({marker,transform,path},index) => <g key={index} transform={transform}>
      <text y="4" fill="currentColor" fontSize="14">{marker}</text>
      <path d={path} stroke="var(--qk-color-border-strong)" strokeWidth="2" strokeLinecap="round"/>
    </g>)}
  </svg>;
}

/** @param props - Host presets and active document selection. @returns Independently browsable preset groups. */
export function EditorListPresetGallery({items,label,selected,scopes,actions,onAction,onSelect,children,className}: EditorListGalleryProps) {
  const catalog = useMemo(() => indexListPresets(items),[items]);
  const [tab,setTab] = useState(() => catalog.presets.get(selected ?? "")?.scope ?? scopes[0]?.value);
  const active = scopes.find(scope => scope.value === tab)?.value ?? scopes[0]?.value ?? "";
  return <QuireSpace className={["qk-editor-list-gallery",className].filter(Boolean).join(" ")} orientation="vertical" gap="surfaceCompact">
    <QuireTabs value={active} onValueChange={setTab} label={label} items={scopes} lazyMount unmountOnExit contentPadding="none"
      renderContent={scope => <QuirePresetGallery label={scope.label} hideLabel items={catalog.groups.get(scope.value) ?? []}
        value={selected ?? null} presentation="icons" maxColumns={3} minItemWidth="88px"
        className="qk-editor-list-gallery__presets" maxHeight="min(380px, 36dvh)" onSelect={onSelect}
        renderPreview={({item}) => <EditorListPreview label={item.label} lines={catalog.presets.get(item.value)?.lines ?? []} />}/>} />
    {!!actions?.length && <QuireSpace gap="inline" wrap={false} block>
      {actions.map(action => <QuireButton key={action.key} block className="qk-layout-grow" size="sm"
        variant={action.variant ?? "soft"} disabled={!!action.disabled} aria-label={action.accessibleLabel ?? action.label}
        leading={action.icon && <QuireIcon name={action.icon}/>} onClick={() => onAction?.(action.key)}>{action.label}</QuireButton>)}
    </QuireSpace>}
    {children}
  </QuireSpace>;
}

/** @param props - Supported names and localized copy. @returns A canonical rule selector. */
export function EditorHorizontalRuleGallery({label,labels,disabled,onSelect}: RuleGalleryProps) {
  return <QuireListbox label={label} hideLabel className="qk-editor-horizontal-rule-gallery" disabled={!!disabled} onSelect={onSelect}
    items={horizontalRulePresets.map(item => ({value:item.id,label:labels[item.id] ?? item.label}))}
    renderItem={({item}) => {
      const style = horizontalRulePresets.find(rule => rule.id === item.value)?.style;
      return <><span className="qk-editor-horizontal-rule-label">{item.label}</span>
        <span className="qk-editor-horizontal-rule-preview" data-variant={style?.variant} aria-hidden
        style={{["--qk-horizontal-rule-thickness" as string]:Math.max(1,(style?.thicknessPt ?? 1)*96/72)+"px"}} /></>;
    }} />;
}

/** @param props - One supported geometry. @returns Memoized, scale-independent thumbnail. */
function Thumbnail({preset}: {preset: DrawingPresetName}) {
  const preview = useMemo(() => createDrawingShapePreview(preset),[preset]);
  return <svg width={shapeGalleryLayout.size} height={shapeGalleryLayout.size} viewBox={preview.viewBox}
    aria-hidden strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
    {preview.paths.map((path,index) => <path key={index} d={path.d} fill={path.fill ? "currentColor" : "none"}
      stroke={path.stroke ? "currentColor" : "none"} vectorEffect="non-scaling-stroke" />)}
  </svg>;
}

/** @param props - Host shape capabilities. @returns Keyboard-accessible drawing palette. */
export function EditorUIShapeGallery({label,locale,presets,className,onSelect,onHighlight,children}: ShapeGalleryProps) {
  const language = useQuireKitLocale();
  const groups = useMemo(() => projectShapeGallery(presets, locale ?? language), [presets, locale, language]);
  const current = useRef({ groups, onHighlight });
  const [gallery] = useState(() => createShapeGalleryHighlight(
    () => current.current.groups, preset => current.current.onHighlight?.(preset)));
  useLayoutEffect(() => { current.current = { groups, onHighlight }; }, [groups, onHighlight]);
  useLayoutEffect(() => gallery.clear, [gallery]);

  return <section className={className ? `qk-editor-shape-gallery ${className}` : "qk-editor-shape-gallery"} aria-label={label}
    onPointerOver={event => gallery.pointerOver(event.target, event.currentTarget)}
    onPointerLeave={gallery.clear}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) gallery.clear(); }}>
    {groups.map(group => <QuirePresetGallery key={group.id} data-shape-category={group.id} label={group.label}
      items={group.items} value={null} presentation="icons" maxColumns={shapeGalleryLayout.columns}
      onSelect={value => { const preset = gallery.resolve(value); if (preset) onSelect(preset); }}
      onHighlightChange={gallery.highlight}
      renderPreview={({item}) => <Thumbnail preset={item.value as DrawingPresetName} />} />)}
    {children}
  </section>;
}
