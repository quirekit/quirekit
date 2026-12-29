import { useLayoutEffect, useRef, useState } from "react";
import { bindMindPreview, mindEditorError, type MindPreviewSource } from "@quirekit/mind-editor/controls";
import type { MindPanelProps } from "../types";

/** @param props - Mounted preview consumer. @returns Lazy thumbnail or the selected high-priority image. */
export function MindPreview({t,locale,renderer,theme,document,priority}: MindPreviewSource & Pick<MindPanelProps,"t"|"locale">) {
  const target = useRef<HTMLSpanElement>(null);
  const [source,update] = useState({image:"",error:""});
  useLayoutEffect(() => {
    if (!target.current) return;
    return bindMindPreview(target.current,{renderer,theme,document,priority},(image,reason) =>
      update({image,error:reason === undefined ? "" : mindEditorError(reason,locale)}));
  },[renderer,theme,document,priority,locale]);
  return <span ref={target} className="qk-mind-editor__template-preview" aria-busy={!source.image && !source.error}>
    {source.image ? <img src={source.image} alt={t("fullPreview",{title:document.root.text})} draggable={false}/>
      : <span className="qk-mind-editor__preview-placeholder" title={source.error}>{t(source.error ? "previewUnavailable" : "previewLoading")}</span>}
  </span>;
}
