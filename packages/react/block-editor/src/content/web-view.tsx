import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { bindWebPreviewActivation, blockWebCardActions, createWebPreviewResize, webLinkTitle,
  type RichContentSurface } from "@quirekit/block-editor/controls";
import { QuireButton, QuireIcon, useClipboardAction } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockToolFrame } from "../toolbar/types";
import { ObjectTools } from "./object-tools";
import { WebCard } from "./web";

/** @param props - Retained card, mounted controls and canonical link handler. @returns Card or live guest with shared commands. */
export function WebView({surface, node, editable, frame, openLink}: {
  surface: RichContentSurface; node: ReturnType<RichContentSurface["snapshot"]>; editable: boolean;
  frame: BlockToolFrame | null; openLink: (editing: boolean) => void;
}) {
  const t = useBlockCopy(), guest = useRef<HTMLIFrameElement>(null);
  const [generation, setGeneration] = useState(0);
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [height, setHeight] = useState<number | null>(null);
  const {copy, copying} = useClipboardAction(() => node);
  const resize = useMemo(() => createWebPreviewResize(surface, () => editable, setHeight), [surface, editable]);
  useLayoutEffect(() => resize.cancel, [resize]);
  const actions = useMemo(() => blockWebCardActions(surface, node, editable, copying, feedback, {
    copy, feedback:setFeedback, openLink,
    reload: () => { setGeneration(count => count + 1); setFailed(false); }
  }), [surface, node, editable, copying, feedback, copy, openLink]);
  useLayoutEffect(() => { setFailed(false); setFeedback(""); }, [node.attrs.url, node.attrs.mode]);
  useLayoutEffect(() => {
    if (guest.current) return bindWebPreviewActivation(surface, guest.current);
  }, [surface, generation, actions?.mode]);
  if (!actions) return null;
  const {metadata, mode, open} = actions;
  const current = height ?? metadata.height;
  return <div className="qk-rich-object qk-rich-web" data-web-view={mode}>
    {frame && <ObjectTools frame={frame} surface={surface} label={actions.label} tools={actions.tools} execute={actions.execute}/>}
    <div className="qk-rich-object__body">
      {mode === "card" ? <div className={editable ? undefined : "qk-rich-web--readable"}
        onClick={editable ? undefined : open} onDoubleClick={editable ? open : undefined}>
        <WebCard metadata={metadata}/>
      </div> : <div className="qk-rich-web-preview-frame" data-resizing={height !== null || undefined}>
        <iframe ref={guest} key={generation} src={metadata.url} title={webLinkTitle(metadata)} style={{height:current}} className="qk-rich-embed"
          sandbox="allow-scripts allow-forms allow-presentation" referrerPolicy="no-referrer" loading="lazy" onError={() => setFailed(true)}/>
        <div className="qk-rich-web-preview-frame__source">
          <span>{failed ? t("网页暂时无法预览") : webLinkTitle(metadata)}</span>
          <QuireButton variant="text" size="xs" onClick={open} trailing={<QuireIcon name="externalLink" size={16}/>}>{t("打开原网页")}</QuireButton>
        </div>
        {editable && <button type="button" className="qk-rich-web-resize" data-rich-interactive="" role="separator" aria-label={t("调整网页预览高度")}
          aria-orientation="horizontal" aria-valuenow={current} aria-valuemin={160} aria-valuemax={800}
          onPointerDown={event => resize.drag(event.nativeEvent, event.currentTarget)} onKeyDown={event => resize.key(event.nativeEvent)}><span/></button>}
      </div>}
    </div>
    {feedback && <span className="qk-rich-web-feedback" role="status">{t(feedback)}</span>}
  </div>;
}
