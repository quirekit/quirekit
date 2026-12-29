import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { bindEditorToolbar } from "@quirekit/editor-ui-react";
import { QuireToolbar } from "@quirekit/ui-react";
import { useMsfeState } from "@quirekit/msfe-react";
import type { MsfeEditor, MsfeTarget, SourceAnchor } from "@quirekit/msfe-core";
import { mobileDockItems, type MdBlockInsertionRequest, type MdToolbarContext,
  selectionToolbarItems, selectionActionOf, withSelectionActions, readMdSelection, sameToolbarItems, toolbarItems } from "@quirekit/md-editor/controls";
import { DesktopInsertion } from "./desktop";
import { MobileTools } from "./mobile";
import { Style } from "./style";
import { useMdControls } from "../controls/context";
import type { MdEditorProps } from "../types";

const renderers = { style: Style, insertion: DesktopInsertion };

/** @param props - Mounted command owner, plugin contributions and dialog dispatcher. @returns The active toolbar presentation. */
export function Toolbar({ editor, plugins, execute, docx, exporters, templateName, mentions, insert, onPanel, onExpanded, selectionActions }: {
  onPanel?: (active: boolean) => void;
  onExpanded?: (active: boolean) => void;
  selectionActions?: MdEditorProps["selectionActions"];
  mentions: MdEditorProps["mentionSource"]; insert(request: MdBlockInsertionRequest): void;
  docx: boolean; exporters: MdEditorProps["exporters"]; templateName: string | undefined;
  editor: MsfeEditor; plugins: MdEditorProps["toolbarPlugins"]; execute: (value: string, target?: MsfeTarget, feedback?: (message: string) => void) => boolean;
}) {
  const { locale, mobile, text } = useMdControls();
  const [revision, invalidate] = useReducer((value: number) => value + 1, 0);
  const [feedback, notify] = useState("");
  useEffect(() => {
    if (!feedback) return;
    return editor.subscribeState({ select: state => state, change: () => notify("") });
  }, [editor, feedback]);
  const anchor = useRef<SourceAnchor | undefined>(undefined);
  useEffect(() => editor.history.subscribe(invalidate), [editor]);
  useEffect(() => () => anchor.current?.release(), [editor]);
  const select = useCallback(() => toolbarItems(editor, locale, docx, templateName, exporters), [editor, locale, revision, docx, templateName, exporters]);
  const entries = useMsfeState(editor, { select, equal: sameToolbarItems }) ?? [];
  const selection = onExpanded !== undefined;
  const base = selection ? withSelectionActions(selectionToolbarItems(entries, editor.state.readOnly), selectionActions)
    : mobile ? mobileDockItems(editor, entries, locale) : entries;
  const context: MdToolbarContext = { editor, locale, insert, mentions, get state() { return editor.state; }, get anchor() { return anchor.current; } };
  const toolbar = bindEditorToolbar(base, selection ? undefined : plugins, "home", editor.state.readOnly);
  /** Capture before the menu changes focus. */
  function capture(): void {
    anchor.current?.release();
    anchor.current = editor.captureAnchor(editor.state.selection.main);
  }
  /** Allow the same synchronous menu choice to activate after its popup has started to close. */
  function release(): void {
    const old = anchor.current;
    queueMicrotask(() => { if (anchor.current === old) { old?.release(); anchor.current = undefined; } });
  }
  if (mobile && !selection) return <MobileTools editor={editor} entries={entries} mentions={mentions} insert={insert}
    onPanel={onPanel} execute={execute} toolbar={toolbar} context={context} renderers={renderers}/>;
  return <div className={selection ? undefined : "md-editor__toolbar-main"} data-qk-not-prose="">
    <QuireToolbar data-qk-not-prose="" className={selection ? undefined : "qk-layout-wide"} context={context} label={text.toolbar} align={selection ? "start" : "center"} preserveFocus items={toolbar.items} renderers={renderers}
      {...(selection ? { variant: "elevated", overflow: "visible" } as const
        : { variant:"outlined", overflow:"scroll" } as const)}
      onOpenChange={event => { onExpanded?.(event.expanded); if (event.expanded) capture(); else release(); }}
      onExecute={event => {
        const value = event.source === "custom" && typeof event.payload === "string" ? event.payload : event.value;
        const action = selectionActionOf(value, selectionActions);
        if (action) { action.run(readMdSelection(editor.state)); return; }
        const captured = ["menu", "custom", "popup"].includes(event.source);
        const target = captured ? anchor.current?.target() : undefined;
        if (captured && !target) return;
        notify("");
        toolbar.execute(editor, value, action => execute(action, target ?? undefined, notify));
      }} />
    {feedback && <p role="status" className="m-0 p-qk-inline qk-type-helper text-qk-text-secondary" data-qk-not-prose="">{feedback}</p>}
  </div>;
}
