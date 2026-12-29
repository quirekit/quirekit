import { forwardRef, useLayoutEffect } from "react";
import { Editor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { useQuireKitLocale } from "@quirekit/ui-react";
import { bindEditorToolbar, EditorWorkspace, editorToolLabels, projectHistoryTools, useEditorSurface } from "@quirekit/editor-ui-react";
import { executeTextTool, useTextTools } from "./marks";
import type { DocumentViewProps } from "./types";

/** @param props - Document definition and native view. @param ref - Current command authority. @returns Rich-text workspace. */
export const DocumentEditor = forwardRef<Editor, DocumentViewProps>(function DocumentEditor(props, ref) {
  const language = useQuireKitLocale(), locale = props.locale ?? language, en = locale.startsWith("en");
  const { host, engine, error, run } = useEditorSurface({ ...props, document: props.content }, ref, ({ container, current, signal }) => {
    container.classList.add("qk-editor-surface--document", "qk-scrollbars");
    const editor = new Editor({
      element: container, docx: props.docx, mode: props.mode, editable: !props.readOnly,
      ...props.content !== undefined && { content: props.content },
      extensions: [...props.starterKit === false ? [] : [StarterKit], ...props.extensions?.map(e => e.configure({})) ?? [], ...props.views.map(create => create(container))]
    });
    editor.on("update", () => { if (!signal.aborted) current().onChange?.(editor); });
    return editor;
  });
  useLayoutEffect(() => {
    if (engine && engine.mountedView?.mode !== props.mode) run(editor => editor.changeMode(props.mode));
    if (engine && engine.isEditable === !!props.readOnly) run(editor => editor.setEditable(!props.readOnly, false));
  }, [engine, props.mode, props.readOnly]);
  const show = !props.renderHeader && props.header !== false && props.starterKit !== false;
  const disabled = !!props.readOnly;
  const { flags, items } = useTextTools(show ? engine : null, disabled, en);
  const toolbar = flags && bindEditorToolbar([...projectHistoryTools(flags, disabled, editorToolLabels(en)), ...items], props.toolbarPlugins, "home", disabled);
  return <EditorWorkspace label={props.title ?? (en ? "Document" : "文档")} locale={locale} theme={props.theme} height={props.height}
    header={engine && props.header !== false && props.renderHeader?.(engine)}
    start={engine && props.renderStart?.(engine)} end={engine && props.renderEnd?.(engine)}
    viewportHeader={engine && props.renderViewportHeader?.(engine)}
    footer={engine && props.renderFooter?.(engine)}
    items={toolbar?.items} onAction={key => run(editor => toolbar?.execute(editor, key, value => {
      if (!editor.isEditable) return;
      if (value === "undo" || value === "redo") {
        editor.commands[value]();
        editor.commands.focus();
      } else executeTextTool(editor, value);
    }))} actions={engine && props.renderActions?.(engine)} status={error && <div role="alert">{error.message}</div>}>
    <div ref={host} aria-busy={!engine && !error} className={props.contentClassName ?? "qk-layout-fill qk-layout-scroll qk-scrollbars"} data-mode={props.mode} />
  </EditorWorkspace>;
});
