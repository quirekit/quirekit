import { useState, useSyncExternalStore } from "react";
import { createBlockWebDraft, localizeBlockEntries, type readWebMetadata, webCardDomain, webLinkTitle } from "@quirekit/block-editor/controls";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireField, QuireIcon, QuireInput, QuireSegmented, QuireSelect, QuireTextarea, useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { ContentForm } from "./types";

/** @param props - Validated user-authored fields. @returns Readable card even when an optional cover cannot load. */
export function WebCard({metadata}: { metadata: NonNullable<ReturnType<typeof readWebMetadata>> }) {
  const [coverFailed, setCoverFailed] = useState("");
  const [iconFailed, setIconFailed] = useState("");
  const icon = metadata.icon && metadata.icon !== iconFailed &&
    <img src={metadata.icon} alt="" referrerPolicy="no-referrer" onError={() => setIconFailed(metadata.icon)}/>;
  return <div className="qk-rich-web-card">
    {metadata.cover && coverFailed !== metadata.cover
      ? <img className="qk-rich-web-card__cover" src={metadata.cover} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setCoverFailed(metadata.cover)}/>
      : <div className="qk-rich-web-card__identity" aria-hidden="true">{icon || <QuireIcon name="link" size={20}/>}</div>}
    <div className="qk-rich-web-card__text"><strong>{webLinkTitle(metadata)}</strong>
      {metadata.description && <p>{metadata.description}</p>}
      <span className="qk-rich-web-card__source">{metadata.cover && icon}{webCardDomain(metadata)}</span></div>
    <QuireIcon className="qk-rich-web-card__external" name="externalLink" size={16}/>
  </div>;
}

/** @param props - New web link or existing object. @returns Validated metadata and presentation choice. */
export function WebForm({editor,request,save,close,failure}: ContentForm) {
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const [draft] = useState(() => createBlockWebDraft(editor,request));
  const [form,setForm] = useState<HTMLDivElement | null>(null);
  const compact = useQuireNarrowLayout(form,draft.compactWidth);
  const state = useSyncExternalStore(draft.subscribe,draft.read,draft.read);
  const views = localizeBlockEntries(locale,draft.views);
  /** Explicitly confirm the chosen presentation before loading any embedded page. */
  function apply() {
    const content = draft.content();
    if (content) save(content);
  }
  return <EditorToolDialog locale={locale} title={t(draft.title)} show restoreFocus={false} error={t(failure || state.error)} onClose={close}
    footer={<><QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={!state.metadata || state.busy} onClick={apply}>{t(draft.submit)}</QuireButton></>}>
    <div ref={setForm} className="qk-rich-form">
      <QuireField label={t("网页地址")} required>{({controlProps}) =>
        <QuireInput {...controlProps} type="url" width="100%" value={state.url} placeholder="https://" invalid={!!state.url && !state.metadata}
          onValueChange={url => draft.update({url})}/>}
      </QuireField>
      {draft.resolve && <QuireButton variant="soft" disabled={!state.metadata || state.busy} onClick={draft.resolve}>
        {t(state.busy ? "正在读取…" : "读取网页信息")}
      </QuireButton>}
      {compact ? <QuireSelect width="100%" label={t("网页展示方式")} items={views} value={state.mode} onValueChange={mode => mode && draft.update({mode})}/>
        : <QuireSegmented label={t("网页展示方式")} items={views} value={state.mode} onValueChange={mode => mode && draft.update({mode})}/>}
      <QuireField label={t("标题")}>{({controlProps}) =>
        <QuireInput {...controlProps} width="100%" value={state.title} placeholder={t(state.domain)} onValueChange={title => draft.update({title})}/>}
      </QuireField>
      <QuireField label={t("说明")}>{({controlProps}) =>
        <QuireTextarea {...controlProps} value={state.description} placeholder={t("可选")} onValueChange={description => draft.update({description})} rows={2}/>}
      </QuireField>
      {state.mode === "card" && <QuireField label={t("封面地址")}>{({controlProps}) =>
        <QuireInput {...controlProps} width="100%" value={state.cover} placeholder={t("可选")} onValueChange={cover => draft.update({cover})}/>}
      </QuireField>}
      {state.mode === "preview" && <QuireSelect label={t("预览高度")} width="100%" value={state.height}
        onValueChange={height => height && draft.update({height})} items={draft.heights}/>}
      {state.metadata && state.mode === "card" && <WebCard metadata={state.metadata}/>}
    </div>
  </EditorToolDialog>;
}
