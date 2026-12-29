import { memo, useLayoutEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { bindRichContentViews, blockDividerOffset, blockResourceActions, collectBlockMediaGallery,
  createBlockDivider, trackBlockObjectSelection,
  type BlockMediaGallery, type BlockResource, type RichContentEntry, type RichContentSurface } from "@quirekit/block-editor/controls";
import { QuireButton, QuireIcon, QuireMediaPlayer, useQuireKitLocale } from "@quirekit/ui-react";
import { AttachmentView } from "./attachment";
import { ObjectTools } from "./object-tools";
import { BlockMedia } from "../media/host";
import { MediaPreview } from "../media/preview";
import { WebView } from "./web-view";
import { useBlockCopy } from "../workspace/copy";
import type { BlockToolFrame } from "../toolbar/types";
import type { Editor } from "@quirekit/core-react";

/** @param props - Current document. @returns Dedicated portals registered before the HTML view creates its node views. */
export function BlockObjects({editor,editable,frame,covered,openLink}: {
  openLink: (editing: boolean) => void;editor: Editor; editable: boolean; frame: BlockToolFrame | null; covered: boolean}) {
  const [entries,setEntries] = useState<readonly RichContentEntry[]>([]);
  useLayoutEffect(() => bindRichContentViews(editor, setEntries), [editor]);
  // Permission and portal identity can affect every node. Ordinary input updates only its own subscription.
  const owner = useMemo(() => covered ? null : frame, [covered, frame?.root, frame?.viewport, frame?.documentHost]);
  return <>
    {entries.map(entry => createPortal(<ObjectBody entry={entry} editable={editable} frame={owner} openLink={openLink}/>, entry.surface.portal, entry.key))}
    {frame && <BlockMedia editor={editor} viewport={frame.viewport} documentHost={frame.documentHost} editable={editable} covered={covered}/>}
  </>;
}

/** @param props - Mounted editor. @returns A single selection observer shared by all retained objects. */
export function BlockObjectSelection({editor}: {editor: Editor}) {
  useLayoutEffect(() => trackBlockObjectSelection(editor),[editor]);
  return null;
}

/** @param props - Retained grid. @returns Shared keyboard and pointer resizing without remounting editable children. */
function Dividers({surface}: {surface: RichContentSurface}) {
  const t = useBlockCopy();
  const [preview,setPreview] = useState<{index:number; widths:number[]} | null>(null);
  const resize = useMemo(() => createBlockDivider(surface,() => surface.editor.isEditable,setPreview),[surface]);
  useLayoutEffect(() => resize.cancel,[resize]);
  const widths: number[] = preview?.widths ?? surface.snapshot().attrs.widths;
  return widths.slice(0,-1).map((value,index) => <button key={index} type="button" className="qk-rich-column-divider"
    data-rich-interactive="" data-resizing={preview?.index===index || undefined} style={{left:blockDividerOffset(widths,index)}}
    role="separator" aria-orientation="vertical" aria-label={t("调整第 {index} 栏宽度",{index:index+1})} aria-valuenow={Math.round(value)}
    aria-valuemin={Math.max(10,value+widths[index+1]!-80)} aria-valuemax={Math.min(80,value+widths[index+1]!-10)}
    onPointerDown={event => resize.drag(event.nativeEvent,index,event.currentTarget)} onKeyDown={event => resize.key(event.nativeEvent,index)}>
    <span className="qk-rich-column-grip" aria-hidden="true"><QuireIcon name="gripVertical" size={12}/></span>
  </button>);
}

/** @param props - Only node changes or edit permission invalidate this object. @returns Media bound to the existing DOM node view. */
const ObjectBody = memo(function ObjectBody({entry,editable,frame,openLink}: {
  openLink: (editing: boolean) => void;
  entry: RichContentEntry; editable: boolean; frame: BlockToolFrame | null;
}) {
  const surface = entry.surface;
  const node = useSyncExternalStore(entry.subscribe, surface.snapshot, surface.snapshot);
  const locale = useQuireKitLocale();
  const t = useBlockCopy(), [preview,setPreview] = useState<BlockMediaGallery | null>(null);
  const attrs = node.attrs, resources: BlockResource[] = attrs.items ?? [];

  if (node.type.name === "webCard") return <WebView {...{surface, node, editable, frame, openLink}}/>;
  if (node.type.name === "inlineAttachment" || attrs.kind === "attachment") {
    return <AttachmentView {...{surface, node, editable, frame}}/>;
  }
  const tools = frame && <ObjectTools frame={frame} surface={surface} {...blockResourceActions(surface, node, editable, locale)}/>;
  if (surface.contentDOM) return editable && <>{tools}<Dividers surface={surface}/></>;
  return <div className="qk-rich-object">
    {tools}
    <div className="qk-rich-object__body">
      {node.type.name === "imageGallery" ? <div className="qk-rich-image-grid" style={{"--qk-gallery-columns":attrs.columns} as CSSProperties}>
        {resources.map((item,index) => <QuireButton key={item.id} layout="content" className="qk-rich-image"
          aria-label={t("查看图片：{name}",{name:item.name})} onClick={() => {
            const pos = surface.position();
            if (pos !== undefined) setPreview(collectBlockMediaGallery(surface.editor,pos,index));
          }}>
          <img src={item.src} alt={item.alt || item.name} loading="lazy" onError={event => { event.currentTarget.dataset.failed = "true"; }}/></QuireButton>)}
        {preview && <MediaPreview editor={surface.editor} gallery={preview} close={() => setPreview(null)}/>}
      </div> : resources[0] && <QuireMediaPlayer data-rich-interactive="" kind={attrs.kind} src={resources[0].src} title={resources[0].name}/>}
    </div>
    {attrs.caption && <p className="qk-rich-caption">{attrs.caption}</p>}
  </div>;
});
