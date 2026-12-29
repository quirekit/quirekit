import { useLayoutEffect, useRef, useState } from "react";
import { bindInlineContentHost, registerBlockMathHost, inlineDateDraft, registerRichContentHost,
  restoreBlockEditorFocus, type BlockMathRequest, type InlineContentRequest, type RichContentRequest } from "@quirekit/block-editor/controls";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireDatePicker, QuireEmojiPicker, useQuireKitLocale } from "@quirekit/ui-react";
import { BlockFormula } from "./math";
import { useBlockCopy } from "../workspace/copy";
import type { BlockEditorWorkspaceProps } from "../workspace/types";
import { BlockDatePopup } from "./date";
import type { BlockToolFrame } from "../toolbar/types";
import type { ContentForm } from "./types";
import { Columns, Templates } from "./layout";
import { WebForm } from "./web";
import { Resources } from "./resources";

/** @param props - Active, editable document. @returns Only the requested form consumes authoring state. */
export function BlockContentTasks({instance,renderMath,frame}: Pick<BlockEditorWorkspaceProps, "instance" | "renderMath"> & {frame: BlockToolFrame}) {
  const {editor} = instance;
  const [task,setTask] = useState<InlineContentRequest | RichContentRequest | BlockMathRequest>();
  const [draft,setDraft] = useState("");
  const [error,setError] = useState("");
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const active = useRef({task,locale});
  useLayoutEffect(() => { active.current = {task,locale}; });
  useLayoutEffect(() => {
    const releaseMath = registerBlockMathHost(editor,setTask);
    const releaseRich = registerRichContentHost(editor,source => { setTask(source); setError(""); });
    const releaseInline = bindInlineContentHost(editor, source => {
      const next = inlineDateDraft(source,active.current.locale);
      setTask(source); setError(next.error); setDraft(next.date ?? "");
    }, () => !!active.current.task);
    return () => { releaseRich(); releaseMath(); releaseInline(); };
  },[editor]);
  const [visible,setVisible] = useState<typeof task>();
  useLayoutEffect(() => {
    if (!task) return;
    // Capture the original selection immediately. Mount after the invoking menu has
    // released its dismissable layer, otherwise it also dismisses the new dialog.
    const request = requestAnimationFrame(() => setVisible(task));
    return () => cancelAnimationFrame(request);
  },[task]);
  if (!task || visible !== task) return null;
  /** Drops pending source identities and restores editor focus. */
  function close() { dismiss(true); }
  /** @param focus - An outside action owns its new focus when the calendar closes. */
  function dismiss(focus: boolean) { setVisible(undefined); setTask(undefined); if (focus) restoreBlockEditorFocus(editor); }
  /** @param ok - Task operation outcome. */
  function finish(ok: boolean) {
    if (!ok) { setError("内容无效或文档已变化，请关闭后重新打开"); return; }
    editor.commands.closeHistory();
    close();
  }
  if ("latex" in task) return <BlockFormula instance={instance} request={task} renderMath={renderMath} close={close}/>;
  if ("value" in task) {
    const save = (value: string) => finish(editor.commands.applyBlockInlineContent(task,value));
    if (task.kind === "date" && task.position !== undefined)
      return <BlockDatePopup editor={editor} frame={frame} request={task} error={t(error)} select={save} close={dismiss}/>;
    return <EditorToolDialog locale={locale} title={t(task.kind === "date" ? "正文日期" : "插入表情")} show onClose={close}
      size={task.kind === "date" ? "mini" : "small"} height="auto" restoreFocus={false} error={t(error)}
      footer={<><QuireButton variant="text" onClick={close}>{t("取消")}</QuireButton>
        {task.kind === "date" && <QuireButton disabled={!draft} onClick={() => save(draft)}>{t("确认")}</QuireButton>}</>}>
      {task.kind === "date" ? <QuireDatePicker label={t("日期")} description={t("选择年、月、日")} width="100%" value={draft || null} onValueChange={value => setDraft(value ?? "")}/>
        : <QuireEmojiPicker autoFocus onSelect={item => save(item.value)}/>}
    </EditorToolDialog>;
  }
  const form: ContentForm = {editor,request:task,close,failure:error,save:content => finish(editor.commands.applyBlockRichContent(task,content))};
  const Form = task.kind === "columns" ? Columns : task.kind === "template" ? Templates
    : task.kind === "webCard" || task.kind === "embed" ? WebForm : Resources;
  return <Form {...form}/>;
}
