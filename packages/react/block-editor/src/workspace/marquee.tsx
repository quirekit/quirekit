import { useLayoutEffect, useState } from "react";
import { bindBlockMarquee, type EditorBlockMarqueePreview } from "@quirekit/block-editor/controls";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui-react";
import type { Editor } from "@quirekit/core-react";
import type { BlockToolFrame } from "../toolbar/types";
import { useBlockCopy } from "./copy";

/** @param props - Live editor and scrollport. @returns The transient exterior drag rectangle. */
export function BlockMarquee({editor,frame}: {editor: Editor; frame: BlockToolFrame}) {
  const [preview, setPreview] = useState<EditorBlockMarqueePreview | null>(null);
  const t = useBlockCopy();
  useLayoutEffect(() => bindBlockMarquee(editor, frame.viewport, setPreview), [editor, frame.viewport]);
  if (!preview) return null;
  const {rect, count} = preview;
  return <EditorUIAnchoredOverlay show unconstrained layer="chrome" label={t("块操作")} anchor={rect}
    viewport={frame.viewport} documentHost={frame.documentHost} onOpenChange={open => { if (!open) setPreview(null); }}>
    <div data-block-marquee="" data-block-count={count} aria-hidden="true"
      className="qk-block-marquee" style={{width:rect.width,height:rect.height}}/>
  </EditorUIAnchoredOverlay>;
}
