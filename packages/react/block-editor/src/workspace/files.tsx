import { useRef, useState } from "react";
import { blockFileMenu, createBlockFileSession, type BlockFileState } from "@quirekit/block-editor/controls";
import { embeddedFileMenu, EditorUIFileMenu, EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton } from "@quirekit/ui-react";
import { useBlockCopy } from "./copy";
import type { BlockHeaderProps } from "./types";

/** @param props - Session with a host-owned title. @returns Shared backup, text and web actions. */
export function BlockFiles(props: BlockHeaderProps) {
  const {instance:{locale},editable} = props;
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const [{busy,pending}, update] = useState<BlockFileState>({busy:false});
  const [session] = useState(() => createBlockFileSession(() => ({
    ...latest.current, editor:latest.current.instance.editor, input:input.current
  }),update));
  const t = useBlockCopy();
  const items = embeddedFileMenu(blockFileMenu(locale,editable,busy), props.embedding);
  return <>
    {props.embedding.fileMenu && !!(items.length || props.embedding.fileItems) && <EditorUIFileMenu embedding={props.embedding} label={t("文件")} backLabel={t("返回文件菜单")} items={items} onSelect={session.select}/>}
    <input type="file" hidden ref={input} onChange={session.choose}/>
    {pending && <EditorToolDialog show locale={locale} size="small" title={t("替换当前正文？")} onClose={session.cancel}
      footer={<>
        <QuireButton variant="text" onClick={session.cancel}>{t("取消")}</QuireButton>
        <QuireButton variant="solid" color="primary" disabled={!editable} onClick={session.confirm}>{t("替换正文")}</QuireButton>
      </>}>
      <p>{t("将使用「{name}」替换当前正文。可以撤销正文替换。", { name:pending.name })}</p>
      {pending.backup && <p>{t("备份中的标题也会替换当前标题。")}</p>}
    </EditorToolDialog>}
  </>;
}
