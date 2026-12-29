import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@quirekit/core-react";
import { bindBlockMediaOwnership, bindBlockMediaContext, blockMediaTools, collectBlockMediaGallery, executeBlockMedia, localizeBlockEntries, readMediaPresentation,
  registerBlockMediaPreview, registerMediaMenu, updateBlockMedia, type BlockMediaContext, type BlockMediaGallery,
  type BlockMediaTask } from "@quirekit/block-editor/controls";
import { EditorUIAnchoredOverlay, EditorUIObjectFrame, EditorUIObjectToolbar } from "@quirekit/editor-ui-react";
import { useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import { MediaForm } from "./form";
import { MediaPreview } from "./preview";

/** @param props - Mounted document and object toolbar ownership. @returns A single measured frame and tools for all media sources. */
export function BlockMedia({editor,viewport,documentHost,editable,covered}: {editor: Editor; viewport: HTMLElement; documentHost: HTMLElement; editable: boolean; covered: boolean}) {
  const t = useBlockCopy(), locale = useQuireKitLocale();
  const [claimed,setClaimed] = useState(false);
  const [context,setContext] = useState<BlockMediaContext | null>(null);
  const [gallery,setGallery] = useState<BlockMediaGallery | null>(null);
  const [dialog,setDialog] = useState<BlockMediaTask | null>(null);
  const rect = context?.frame.rect;
  const anchor = useMemo(() => rect ? {x:rect.x,y:rect.y,rects:[rect]} : null, [rect]);
  const current = useRef<BlockMediaContext | null>(null);
  /** @param action - Context menus and overlays use identical object commands. */
  function execute(action: string) { setDialog(executeBlockMedia(editor,current.current,action)); }
  useLayoutEffect(() => {
    const releasePreview = registerBlockMediaPreview(editor,pos => setGallery(collectBlockMediaGallery(editor,pos)));
    const releaseMenu = registerMediaMenu(editor,execute);
    const releaseOwner = bindBlockMediaOwnership(editor, viewport, () => current.current?.target.pos, setClaimed);
    const release = bindBlockMediaContext(editor,viewport,state => { current.current = state; setContext(state); });
    return () => { current.current = null; releaseOwner(); release(); releaseMenu(); releasePreview(); };
  },[editor,viewport]);
  return <>
    {context && editable && <EditorUIObjectFrame portalTarget={documentHost} frame={context.frame} identity={context.target} viewport={viewport}
      maximumWidth={context.maximumWidth} lockAspectRatio={readMediaPresentation(context.target.node.attrs.media).lockAspectRatio}
      onResize={({rect}) => updateBlockMedia(editor,context.target,{width:rect.width,height:rect.height})}/>}
    {context && !covered && !claimed && !gallery && !dialog && <EditorUIAnchoredOverlay show anchor={anchor}
      viewport={viewport} documentHost={documentHost} layer="chrome" label={t("图片快捷工具")} placement="top"
      onOpenChange={open => { if (!open) setContext(null); }}>
        <div data-block-media-tools="" data-compact={context.compact || undefined}>
          <EditorUIObjectToolbar overflow="collapse" mode={context.compact ? "mobile" : "desktop"}
            popupPresentation={context.compact ? "bottom" : "anchored"} label={t("图片快捷工具")} items={localizeBlockEntries(locale,blockMediaTools(editor,context))}
            onExecute={({value}) => execute(value)}/>
        </div>
    </EditorUIAnchoredOverlay>}
    {gallery && <MediaPreview editor={editor} gallery={gallery} close={() => setGallery(null)}/>}
    {dialog && <MediaForm editor={editor} source={dialog} close={() => setDialog(null)}/>}
  </>;
}
