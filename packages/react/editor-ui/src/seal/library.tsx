import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { QuireTag, QuireButton, QuireEmptyState, QuireIcon, QuireIconButton, QuireInspector, QuireListbox, QuireMenu, QuirePresetGallery,
  useQuireKitLocale } from "@quirekit/ui-react";
import { describeEditorSealBinding, editorSealGallery, editorSealBindingActions, editorSealLibraryDragType } from "@quirekit/editor-ui/controls";
import type { BindingProps, LibraryProps, PlacementsProps } from "./types";

/** @param props - Exact immutable picture. @returns A preview released on removal or replacement. */
function Preview({png}: {png: Uint8Array}) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    const url = URL.createObjectURL(new Blob([new Uint8Array(png)],{type:"image/png"}));
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  },[png]);
  return <img src={src} alt="" className="qk-editor-seal-library__image" draggable={false} />;
}

/** @param props - Persistent library with host-specific extra actions. @returns Accessible appearances with create and edit commands. */
export function EditorSealLibrary(props:LibraryProps) {
  const gallery = editorSealGallery(props.locale,props.items,props.describe);
  return <section className="qk-editor-seal-library qk-layout-stack">
    <div className="qk-editor-seal-library__actions qk-layout-field">
      <QuireButton variant="outline" size="sm" onClick={() => props.onCreate("signature")}>{gallery.signature}</QuireButton>
      <QuireButton variant="outline" size="sm" onClick={() => props.onCreate("seal")}>{gallery.seal}</QuireButton>
    </div>
    {props.controls}
    <QuirePresetGallery label={gallery.label} value={props.selected ?? null} items={gallery.cards}
      minItemWidth="112px" maxColumns={2} empty={<QuireEmptyState title={gallery.empty} size="sm"/>}
      onSelect={id => { const item = gallery.byId.get(id); if (item) props.onPick(item); }}
      itemDraggable onItemDragstart={(e,id) => {
        e.dataTransfer.setData(props.dragType ?? editorSealLibraryDragType,id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      renderPreview={({item}) => <Preview png={gallery.byId.get(item.value)!.png} />}
      renderActions={({item}) => {
        const record = gallery.byId.get(item.value)!;
        const actions = gallery.menu(props.itemActions?.(record),!!props.onEdit,!!props.onRemove);
        const label = gallery.title(record.name);
        return actions.length ? <QuireMenu ariaLabel={label} items={actions} trigger={<QuireIconButton label={label}
          size="xs" variant="ghost"><QuireIcon name="moreHorizontal" /></QuireIconButton>} onSelect={key => {
            if (key==="edit") props.onEdit?.(record);
            else if (key==="remove") props.onRemove?.(record);
            else if (key.startsWith("host:")) props.onAction?.(record,key.slice(5));
          }} /> : null;
      }} />
  </section>;
}

/** @param props - Certificate-state projection and host commands. @returns Status with permitted binding operations. */
export function EditorSealBinding(props: BindingProps) {
  const inherited = useQuireKitLocale(), locale=props.locale ?? inherited;
  const actions=editorSealBindingActions(props,{canBind:!!props.canBind,canUnbind:!!props.canUnbind,disabled:!!(props.busy || props.disabled)},locale);
  return <div className="qk-editor-seal-binding qk-layout-field-tight qk-layout-break">
    <QuireTag size="sm">{describeEditorSealBinding(props, locale)}</QuireTag>
    {props.holder && <span>{props.holder}</span>}
    {props.validTo && <span>{props.validTo}</span>}
    {actions.map(item => <QuireButton key={item.value} size="xs" disabled={!!item.disabled}
      busy={item.value === "bind" && !!props.busy} variant={item.value === "bind" ? "soft" : "text"}
      onClick={item.value === "bind" ? props.onBind : props.onUnbind}>{item.label}</QuireButton>)}
  </div>;
}

/** @param props - Pending document positions. @returns Placement navigator and current actions. */
export function EditorSealPlacements(props:PlacementsProps) {
  const locale=useQuireKitLocale(), zh=(props.locale ?? locale)==="zh-CN";
  const selected=props.items.find(item => item.id === props.selected);
  return <section className="qk-editor-seal-placements qk-layout-stack">
    <QuireListbox label={zh ? "待签章位" : "Pending placements"} density="compact" disabled={!!props.disabled}
      items={props.items.map(item => ({value:item.id,label:item.name,...(item.detail && {description:item.detail})}))}
      value={props.selected ? [props.selected] : []} onSelect={props.onPick}
      empty={<p className="qk-editor-seal-placements__empty">{props.empty}</p>} />
    {selected && (props.actions || props.onRemove) && <div className="qk-editor-seal-placements__actions qk-layout-field-tight">
      {props.actions?.(selected)}
      {props.onRemove && <QuireButton color="danger" variant="text" disabled={!!props.disabled}
        onClick={() => props.onRemove?.(selected.id)}>{zh ? "移除" : "Remove"}</QuireButton>}
    </div>}
  </section>;
}

/** @param props - Placement eligibility and product-specific settings. @returns Guarded placement action. */
export function EditorSealPlacementControls(props:{locale:string;canPlace:boolean;hint?:string;onPlace:()=>void;actions?:ReactNode;feedback?:ReactNode;children?:ReactNode}) {
  const zh = props.locale==="zh-CN";
  return <section className="qk-editor-seal-placement-controls qk-layout-field">
    <h3>{zh ? "放置方式" : "Placement"}</h3>
    {props.children}
    {props.hint && <p>{props.hint}</p>}
    <div className="qk-editor-seal-placement-controls__actions qk-layout-options">
      <QuireButton variant="outline" size="sm" disabled={!props.canPlace}
        onClick={props.onPlace}>{zh ? "放置" : "Place"}</QuireButton>
      {props.actions}
    </div>
    {props.feedback}
  </section>;
}

/** @param props - Document actions and library. @returns Scrollable signing workspace. */
export function EditorSealSigningPane(props:HTMLAttributes<HTMLElement> & {locale?:string;onClose:()=>void;children:ReactNode;footer?:ReactNode}) {
  const {locale, className, onClose, onKeyDown, children, footer, ...attributes} = props;
  const language=useQuireKitLocale(), zh=(locale ?? language)==="zh-CN";
  const title=zh ? "盖章签署" : "Sign and stamp";
  return <aside {...attributes} aria-label={title} className={["qk-editor-signing-pane qk-layout-column",className].filter(Boolean).join(" ")} onKeyDown={e => {
    onKeyDown?.(e);
    if (e.key==="Escape" && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); onClose(); }
  }}>
    <QuireInspector title={title} variant="embedded" width="100%" className="qk-editor-signing-pane__inspector"
      footer={footer && <div className="qk-editor-signing-pane__actions qk-layout-row">{footer}</div>}
      actions={<QuireIconButton inline className="qk-panel-close" label={zh ? "关闭盖章签署" : "Close signing pane"} onClick={onClose}>
        <QuireIcon name="close" /></QuireIconButton>}>
      <div className="qk-editor-signing-pane__content qk-layout-panel">{children}</div>
    </QuireInspector>
  </aside>;
}

export { EditorSignatureReview } from "./review";
