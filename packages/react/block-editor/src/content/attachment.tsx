import { useMemo } from "react";
import { blockAttachmentPresentation, type RichContentSurface } from "@quirekit/block-editor/controls";
import { QuireAttachments, QuireFileIcon } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockToolFrame } from "../toolbar/types";
import { ObjectTools } from "./object-tools";

/** @param props - Current attachment snapshot and editing permission. @returns An editable reference or a direct read-only download. */
export function AttachmentView({surface, node, editable, frame}: {
  surface: RichContentSurface; node: ReturnType<RichContentSurface["snapshot"]>; editable: boolean; frame: BlockToolFrame | null;
}) {
  const t = useBlockCopy();
  const presentation = useMemo(() => blockAttachmentPresentation(surface, node, editable), [surface, node, editable]);
  const Reference = editable ? "span" : "a";
  return <span className="qk-rich-object qk-attachment-object" data-attachment-view={presentation.mode}>
    {frame && <ObjectTools surface={surface} frame={frame} label="附件快捷工具" tools={presentation.tools} execute={presentation.execute}/>}
    <span className="qk-rich-object__body qk-attachment-object__body" onClick={event => presentation.click(event.nativeEvent)}>
      {node.isInline ? <span className="qk-attachment-references" role="group" aria-label={t("文档附件")}>
        {presentation.fileItems.map(item => <Reference key={item.id} className="qk-attachment-reference"
          data-attachment-id={item.id} title={item.name}
          {...(!editable && {href:item.url, download:item.name, target:"_blank", rel:"noopener noreferrer"})}>
          <QuireFileIcon className="qk-attachment-reference__icon" name={item.name} mediaType={item.mediaType} size={12}/>
          <span className="qk-attachment-reference__name" dir="auto">{item.name}</span>
        </Reference>)}
      </span> : <QuireAttachments label={t("文档附件")} layout="list" preview={false} items={presentation.fileItems} onAction={presentation.action}/>}
    </span>
    {!node.isInline && node.attrs.caption && <span className="qk-rich-caption">{node.attrs.caption}</span>}
  </span>;
}
