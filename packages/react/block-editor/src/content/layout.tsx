import { useMemo, useState } from "react";
import { blockColumnPresets, commitBlockColumns, initialBlockColumns, localizeBlockEntries, translateBlockText,
  blockTemplateGallery, initialBlockTemplates, updateBlockTemplates, blockTemplateSubmit } from "@quirekit/block-editor/controls";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireField, QuireIcon, QuireIconButton, QuireInput, QuirePresetGallery, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { ContentForm } from "./types";

/** @param props - Captured insertion or layout update. @returns The same ratios and content-preserving command as the Vue form. */
export function Columns({editor, request, close, failure, save}: ContentForm) {
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const [value,setValue] = useState(() => initialBlockColumns(request));
  const [error,setError] = useState("");
  /** Apply through the same source-bound command as the toolbar. */
  function apply() { setError(commitBlockColumns(editor,request,value,save,close)); }
  return <EditorToolDialog locale={locale} title={t("分栏布局")} size="mini" height="auto" show restoreFocus={false} error={t(failure || error)} onClose={close} footer={<>
    <QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton>
    <QuireButton variant="solid" color="primary" onClick={apply}>{t(request.node ? "应用" : "插入分栏")}</QuireButton></>}>
    <QuirePresetGallery label={t("栏数与比例")} value={value} onValueChange={next => next && setValue(next)} maxColumns={3} minItemWidth="96px"
      items={localizeBlockEntries(locale,blockColumnPresets)} renderPreview={({item}) => <div className="qk-rich-column-preview">
        {blockColumnPresets.find(p => p.value === item.value)!.widths.map((flex,i) => <i key={i} style={{flex}}/>)}</div>}/>
    <p className="qk-rich-help">{t("内容可以直接编辑；拖动栏间分隔线调整宽度。减少栏数会合并内容。")}</p>
  </EditorToolDialog>;
}

/** @param props - Immutable selection at open. @returns Bundled and local recipes using the same schema check. */
export function Templates({editor,request,close,failure,save}: ContentForm) {
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const [state, update] = useState(() => initialBlockTemplates(editor));
  const [name, setName] = useState<string>();
  const gallery = useMemo(() => blockTemplateGallery(editor,state,key => translateBlockText(locale,key)),[editor,state,locale]);
  /** @param remove - Delete one saved recipe, or capture the current selection when omitted. */
  function persist(remove?: string) {
    const next = updateBlockTemplates(editor,request,state,remove ? {remove} : {save:name ?? ""});
    update(next);
    if (!next.error && !remove) setName(undefined);
  }
  /** Apply a new copy with fresh identities, retaining the source until success. */
  function insert() {
    const content = gallery.content();
    if (content) save(content);
  }
  return <EditorToolDialog locale={locale} title={t("块模板")} show restoreFocus={false} error={t(failure || state.error)} onClose={close} footer={<>
    <QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton>
    <QuireButton variant="solid" color="primary" disabled={!gallery.canInsert} onClick={insert}>{t("插入模板")}</QuireButton></>}>
    <QuirePresetGallery label={t("选择模板")} value={state.selected} onValueChange={selected => update({...state,selected})}
      items={gallery.items} maxColumns={2} minItemWidth="180px"
      renderPreview={({item}) => <div className="qk-rich-template-preview">{gallery.byId.get(item.value)?.lines
        .map((line,i) => <span key={i}>{line}</span>)}</div>}
      renderActions={({item}) => gallery.byId.get(item.value)?.custom &&
        <QuireIconButton label={t("删除模板：{name}",{name:item.label})} variant="ghost" onClick={() => persist(item.value)}><QuireIcon name="trash"/></QuireIconButton>}/>
    {name === undefined ? <QuireButton disabled={!state.storage} variant="text" leading={<QuireIcon name="plus"/>}
      onClick={() => setName("")}>{t("将当前块存为模板")}</QuireButton> :
      <div className="qk-rich-form-row">
        <QuireField label={t("模板名称")}>{({controlProps}) =>
          <QuireInput {...controlProps} value={name} width="100%" onValueChange={setName} onKeyDown={event => {
            if (blockTemplateSubmit(event.nativeEvent,name)) persist();
          }}/>}
        </QuireField>
        <QuireButton disabled={!name.trim()} variant="soft" onClick={() => persist()}>{t("保存模板")}</QuireButton>
      </div>}
  </EditorToolDialog>;
}
