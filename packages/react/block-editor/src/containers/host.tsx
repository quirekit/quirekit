import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@quirekit/core-react";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui-react";
import { QuireCard, QuireDrawerContent, QuireDrawerRoot, QuireEmojiPicker, QuireOverlayProvider } from "@quirekit/ui-react";
import { bindBlockContainers, type BlockContainerEntry, type BlockContainerTarget } from "@quirekit/block-editor/controls";
import { useBlockCopy } from "../workspace/copy";
import type { BlockToolFrame } from "../toolbar/types";
import { ContainerControls } from "./controls";
import { ContainerForm } from "./form";
import type { BlockContainerHost } from "./types";

/** @param props - A retained document view and its scrolling overlay. @returns Header portals and at most one settings draft. */
export function BlockContainers({editor,frame,compact}: {editor:Editor; frame:BlockToolFrame | null; compact:boolean}) {
  const t = useBlockCopy();
  const control = useRef<BlockContainerHost | null>(null);
  const popup = useRef<HTMLDivElement | null>(null);
  const drawer = useRef<HTMLDivElement | null>(null);
  const [entries, setEntries] = useState<readonly BlockContainerEntry[]>([]);
  const [task,setTask] = useState<{target: BlockContainerTarget; anchor: ReturnType<BlockContainerHost["measure"]>} | null>(null);
  const [surface,setSurface] = useState<HTMLDivElement | null>(null);
  const bind = useCallback((node: HTMLDivElement | null) => { popup.current = node; setSurface(node); },[]);
  useLayoutEffect(() => {
    setEntries([]); setTask(null);
    const host = bindBlockContainers(editor, () => popup.current, setEntries, target => {
      setTask(target ? {target, anchor:host.measure()} : null);
    });
    control.current = host;
    return () => { control.current = null; host.dispose(); };
  }, [editor]);
  const host = control.current, target = task?.target;
  if (!host) return null;
  const label = t(target?.mode === "emoji" ? "高亮块表情" : "容器设置");
  const content = target && (target.mode === "emoji"
    ? <QuireEmojiPicker autoFocus onSelect={item => host.apply({emoji:item.value})}/>
    : <ContainerForm key={target.position} target={target} host={host}/>);
  return <>
    {entries.map(entry => createPortal(<ContainerControls entry={entry} host={host}/>,entry.surface.header,String(entry.key)))}
    {task && frame && (compact ? <QuireDrawerRoot open side="bottom" dragEnabled={false} restoreFocus={false}
      initialFocusEl={() => drawer.current?.querySelector<HTMLInputElement>('input:not([type="hidden"])') ?? null}
      onOpenChange={opened => { if (!opened) host.close(true); }}>
      <QuireDrawerContent title={label} size="large" portalTarget={frame.root.ownerDocument.body}>
        <div ref={drawer} data-block-container-popup="">{content}</div>
      </QuireDrawerContent>
    </QuireDrawerRoot> : <EditorUIAnchoredOverlay show label={label} anchor={task.anchor} resolveAnchor={host.measure} placement="bottom-start"
      viewport={frame.viewport} documentHost={frame.documentHost} onOpenChange={opened => { if (!opened) host.close(); }}>
      <div ref={bind} className="qk-block-container-popup" data-block-container-popup="">
        {surface && <QuireOverlayProvider target={surface} strategy="absolute">
          <QuireCard className="qk-block-container-popup__surface" variant="raised" density="compact" role="dialog" aria-label={label}>
            {content}
          </QuireCard>
        </QuireOverlayProvider>}
      </div>
    </EditorUIAnchoredOverlay>)}
  </>;
}
