import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  applyMdLinkAction, bindMdLinkContext, bindMdLinkHover, mdDisplayUrl, mdLinkActions,
  type MdLinkContext, type MdLinkPreview,
} from "@quirekit/md-editor/controls";
import { QuireButton, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuireTag, QuireToolbar, useClipboardAction } from "@quirekit/ui-react";
import type { MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import type { MdDocumentLinks } from "@quirekit/md-editor";
import { useMdControls } from "../controls/context";
import { MdProse } from "../reader";

/** @param props - Source owner and the product's live overlay host. @returns Click tools and one modeless hover preview. */
export function LinkCards({editor,portal,preview,edit}:{
  editor:MsfeEditor;portal:RefObject<HTMLElement | null>;preview:MdDocumentLinks["preview"];edit(target:MsfeTarget):void;
}) {
  const {text,locale,mobile} = useMdControls();
  const [current,setCurrent] = useState<MdLinkContext | null>(null), [feedback,setFeedback] = useState("");
  const binding = useRef<ReturnType<typeof bindMdLinkContext> | null>(null);
  const {copy,copying} = useClipboardAction(() => current);
  useLayoutEffect(() => {
    const owner = bindMdLinkContext(editor,value => { setCurrent(value); setFeedback(""); });
    binding.current = owner;
    return () => { binding.current = null; owner.dispose(); };
  },[editor]);
  const display = current ? mdDisplayUrl(current) : "";
  /** @param value - Link action targeting the occurrence captured when the author tapped. */
  async function execute(value:string):Promise<void> {
    if (!current) return;
    const action = applyMdLinkAction(editor,current,value,copy);
    const result = action instanceof Promise ? await action : action;
    if (editor.scope.disposed || !binding.current) return;
    if (result === "focus") { editor.focus(); return; }
    if (!current.anchor.target()) return;
    if (typeof result !== "string") {
      binding.current.close();
      // Remove the popover's dismissal layer before giving focus to the link editor.
      queueMicrotask(() => { if (!editor.scope.disposed) edit(result.target); });
    } else if (result === "close") binding.current.close();
    else setFeedback(text[result]);
  }
  return <>
    <QuirePopoverRoot open={!!current} placement="bottom-start" autoFocus={false} restoreFocus={false}
      onOpenChange={open => { if (!open) binding.current?.close(); }} onEscapeKeyDown={() => editor.focus()}>
      <QuirePopoverAnchor><span className="md-link-context__anchor" style={current?.position}/></QuirePopoverAnchor>
      {current && <QuirePopoverContent portalTarget={portal.current ?? editor.element.ownerDocument.body} padding="none" width="min(400px, calc(100vw - 32px))"
        data-md-link-context="" aria-label={text.link}>
        <div className="md-link-context qk-layout-row">
          <QuireButton variant="text" className="md-link-context__url qk-layout-grow" title={display} aria-label={text.openTextLink+": "+display}
            onPointerDown={event => event.preventDefault()} onClick={() => execute("open")}><span className="qk-layout-truncate">{display}</span></QuireButton>
          <QuireToolbar className="md-link-context__actions" items={mdLinkActions(locale,editor.state.readOnly,copying)}
            label={text.link} variant="plain" mode={mobile ? "mobile":"desktop"} overflow="visible" align="start" preserveFocus
            onExecute={event => execute(event.value)}/>
        </div>
        {feedback && <p role="status" className="md-link-context__feedback qk-layout-caption">{feedback}</p>}
      </QuirePopoverContent>}
    </QuirePopoverRoot>
    {!current && <HoverCard editor={editor} portal={portal} preview={preview}/>}
  </>;
}

/** @param props - Shared link source and optional document loader. @returns A read-only preview without a second editor. */
function HoverCard({editor,portal,preview}:Omit<Parameters<typeof LinkCards>[0],"edit">) {
  const {text,locale} = useMdControls();
  const [card,publish] = useState<MdLinkPreview | null>(null);
  const owner = useRef<ReturnType<typeof bindMdLinkHover> | null>(null);
  useLayoutEffect(() => {
    const binding = bindMdLinkHover(editor,preview,publish);
    owner.current = binding;
    return () => { owner.current = null; binding.dispose(); };
  },[editor,preview]);
  const content = card?.content;
  return <QuirePopoverRoot open={!!card} placement="bottom-start" autoFocus={false} restoreFocus={false}
    onOpenChange={open => { if (!open) owner.current?.close(); }}>
    <QuirePopoverAnchor><span className={card?.preview ? "md-document-preview__anchor":"md-text-link-card__anchor"} style={card?.anchor}/></QuirePopoverAnchor>
    {card && <QuirePopoverContent width={card.preview ? "min(440px, calc(100vw - 32px))":"min(300px, calc(100vw - 32px))"}
      padding={card.preview ? "none":"default"} portalTarget={portal.current ?? editor.element.ownerDocument.body}
      onPointerEnter={() => owner.current?.keepOpen()} onPointerLeave={() => owner.current?.scheduleClose()}>
      {card.preview && <div className="md-document-preview" data-md-document-preview="">
        <div className="md-document-preview__body"><MdProse content={card.preview.markdown} identity={card.url} locale={locale}/></div>
        <footer className="md-document-preview__footer">
          <span className="md-document-preview__description qk-layout-truncate">{card.preview.description}</span>
          <a className="md-document-preview__open" href={card.url} onClick={() => owner.current?.close()}>{text.openDocument}</a>
        </footer>
      </div>}
      {content && <div className="md-text-link-card qk-layout-stack" data-md-text-link-card="">
        {content.subtitle && <span className="md-text-link-card__subtitle">{content.subtitle}</span>}
        <p className="md-text-link-card__title qk-layout-break">{content.title}</p>
        {content.description && <p className="md-text-link-card__description qk-layout-break">{content.description}</p>}
        {(content.status || !!content.fields?.length) && <div className="md-text-link-card__meta">
          {content.status && <QuireTag size="xs" color={content.status.tone ?? "neutral"}>{content.status.label}</QuireTag>}
          {content.fields?.map(field => <span key={field.label}>{field.label} {field.value}</span>)}
        </div>}
        {card.url && <a className="md-text-link-card__open" href={card.url} target="_blank" rel="noopener noreferrer"
          onClick={() => owner.current?.close()}>{text.openTextLink}</a>}
      </div>}
    </QuirePopoverContent>}
  </QuirePopoverRoot>;
}
