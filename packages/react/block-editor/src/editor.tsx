import { forwardRef } from "react";
import { DocumentEditor, type Editor, type DocumentEditorProps } from "@quirekit/core-react";
import { BlockToolbar } from "./toolbar/surface";
import { htmlViewExtension } from "@quirekit/view-html";

/** @param props - Initial source and extensions. @param ref - Core command API. @returns Continuous-flow block workspace. */
export const BlockEditor = forwardRef<Editor, DocumentEditorProps>(function BlockEditor(props, ref) {
  return <DocumentEditor {...props} ref={ref} mode="html"
    {...props.starterKit !== false && {renderHeader:(editor: Editor) => <BlockToolbar editor={editor} options={props}/>}}
    views={[() => htmlViewExtension()]} />;
});
