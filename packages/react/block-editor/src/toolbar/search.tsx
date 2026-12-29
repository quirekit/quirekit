import { useLayoutEffect, useState } from "react";
import { createBlockSearch } from "@quirekit/block-editor/controls";
import { EditorToolDialog, EditorUIFloatingPanel } from "@quirekit/editor-ui-react";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput, QuireToggleGroup, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockDialogProps } from "./types";

/** @param props - One open search task. @returns A live result summary scoped to this session. */
export function BlockSearch({editor,close,frame,replace = true}: BlockDialogProps & {frame?:{root:HTMLElement;viewport:HTMLElement}; replace?:boolean}) {
  const locale = useQuireKitLocale();
  const t = useBlockCopy();
  const [task] = useState(() => createBlockSearch(editor));
  const [query, setQuery] = useState(task.query);
  const [replacement, setReplacement] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [snapshot, setSnapshot] = useState(task.snapshot);
  const limited = options.includes("selection");
  const {count, activeIndex, lastReplaceAll} = snapshot;
  useLayoutEffect(() => task.subscribe(setSnapshot), [task]);
  useLayoutEffect(() => { task.search(query,options); }, [query,options,task]);
  useLayoutEffect(() => { if (limited && !snapshot.scoped) editor.commands.clearSearch(); }, [limited,snapshot.scoped,editor]);
  const panel = <div className="qk-block-search" onKeyDown={event => {
      if (event.key !== "Enter" || event.nativeEvent.isComposing || (event.target as HTMLElement).tagName !== "INPUT") return;
      event.preventDefault();
      if (event.shiftKey) editor.commands.findPrevious();
      else editor.commands.findNext();
    }}>
      <QuireInput aria-label={t("查找内容")} placeholder={t("查找文档内容")} width="100%" value={query} onValueChange={setQuery} autoFocus/>
      {replace && <QuireInput aria-label={t("替换内容")} placeholder={t("替换为（留空可删除）")} width="100%" value={replacement}
        onValueChange={setReplacement} disabled={!editor.isEditable}/>}
      <QuireToggleGroup label={t("查找替换")} size="xs" multiple value={options} onValueChange={setOptions} items={[
        {value:"case",label:t("区分大小写")}, {value:"word",label:t("全字匹配")},
        ...(snapshot.scoped || limited ? [{value:"selection",label:t("选区内查找")}] : [])
      ]}/>
      <div className="qk-block-search__row">
        <span role="status" className="qk-block-search__count">{count ? (activeIndex + 1) + " / " + count : t("无匹配结果")}</span>
        <QuireIconButton label={t("上一个匹配")} size="sm" variant="ghost" disabled={!count} onClick={() => editor.commands.findPrevious()}><QuireIcon name="chevronUp"/></QuireIconButton>
        <QuireIconButton label={t("下一个匹配")} size="sm" variant="ghost" disabled={!count} onClick={() => editor.commands.findNext()}><QuireIcon name="chevronDown"/></QuireIconButton>
      </div>
      {replace && <div className="qk-block-search__row qk-block-search__actions">
        <QuireButton size="sm" variant="soft" disabled={!editor.isEditable || !count} onClick={() => task.replace(replacement,false)}>{t("替换")}</QuireButton>
        <QuireButton size="sm" variant="soft" disabled={!editor.isEditable || !count} onClick={() => task.replace(replacement,true)}>{t("全部替换")}</QuireButton>
      </div>}
      {lastReplaceAll && <p role="status" className="qk-type-helper">{t("已替换 {count} 处，跳过 {skipped} 处", {count:lastReplaceAll.replaced,skipped:lastReplaceAll.skipped})}</p>}
    </div>;
  return frame ? <EditorUIFloatingPanel {...frame} open title={t("查找替换")} closeLabel={t("关闭查找")} onClose={close}>{panel}</EditorUIFloatingPanel>
    : <EditorToolDialog locale={locale} title={t("查找替换")} show onClose={close}>{panel}</EditorToolDialog>;
}
