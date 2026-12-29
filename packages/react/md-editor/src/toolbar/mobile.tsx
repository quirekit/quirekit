import { useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentProps } from "react";
import type { bindEditorToolbar } from "@quirekit/editor-ui-react";
import type { MsfeEditor, MsfeTarget } from "@quirekit/msfe-core";
import {
  bindMobileTask, isMdDockPanel, createMdMobileTools, mobileFileDirectory, mobileFloatingTheme, mobileFormatRows, mobileListItems,
  mobileListPoint, type MdBlockInsertionRequest, type MdToolbarContext,
} from "@quirekit/md-editor/controls";
import {
  QuireActionDirectory, QuireFileIcon, QuireIcon, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot,
  QuireTaskPanel, QuireThemeProvider, QuireToolbar, type QuireKitToolbarEntry,
} from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";
import type { MdEditorProps } from "../types";
import { MobileInsertion } from "./insertion";

/** @param props - Native command dispatcher and current projection. @returns Dock, anchored list and continuous touch formatting. */
export function MobileTools({ editor, entries, mentions, insert, onPanel, execute, toolbar, context, renderers }: {
  editor:MsfeEditor; entries:readonly QuireKitToolbarEntry[]; mentions:MdEditorProps["mentionSource"];
  insert(request:MdBlockInsertionRequest):void; onPanel:((active:boolean) => void) | undefined;
  execute:(value:string, target?:MsfeTarget) => boolean; toolbar: ReturnType<typeof bindEditorToolbar<MsfeEditor>>;
  context:MdToolbarContext; renderers:ComponentProps<typeof QuireToolbar>["renderers"];
}) {
  const { locale, text, overlay, root, fixed, mobileTask } = useMdControls();
  const portal = overlay?.current ?? editor.element.ownerDocument.body;
  const tools = useMemo(() => createMdMobileTools(editor), [editor]);
  const trigger = useRef<HTMLElement | null>(null), handoff = useRef(false), requested = useRef(false);
  const [panel, setPanel] = useState(""), [branch, setBranch] = useState(""), [feedback, notify] = useState("");
  const [overflow, setOverflow] = useState(false), [point, setPoint] = useState({left:"0px",top:"0px"});
  const [task, setTask] = useState<HTMLElement | null>(null), [extra, setExtra] = useState<HTMLElement | null>(null);
  const [, refresh] = useReducer((n:number) => n + 1, 0);
  const active = !!panel || overflow, surface = panel ? task : extra;

  /** Close only this panel's retained target. */
  function close(): void {
    requested.current = false;
    setBranch(""); setPanel(""); notify(""); tools.close();
  }
  useLayoutEffect(() => tools.close, [tools]);
  useLayoutEffect(() => {
    if (!active) return;
    onPanel?.(true);
    return () => onPanel?.(false);
  }, [active, onPanel]);
  useLayoutEffect(() => {
    if (!active) return;
    const task = bindMobileTask(editor, surface, root?.current ?? null, !!fixed);
    if (mobileTask) mobileTask.current = surface;
    // Only an open surface tracks its physical obstruction and accepted selection changes.
    const stop = editor.subscribeState({ select: state => state, change: (next, previous) => {
      if (!tools.allowed(!!panel && panel !== "files")) { close(); return; }
      notify("");
      if (next.selection !== previous.selection) { task?.schedule(); if (panel === "format") refresh(); }
    } });
    return () => {
      stop(); task?.dispose();
      if (mobileTask?.current === surface) mobileTask.current = null;
    };
  }, [editor, tools, active, panel, fixed, root, surface, mobileTask]);

  const files = useMemo(() => mobileFileDirectory(panel === "files" ? entries : [], branch), [entries, branch, panel]);
  /** @param value - Branch to enter, or the empty root. */
  function navigate(value:string): void {
    setBranch(value);
    queueMicrotask(() => task?.querySelector<HTMLButtonElement>(value ? "button[data-action-value]:enabled" :
      `[data-action-value="${branch}"]`)?.focus());
  }
  /** @param value - File operation or submenu. */
  function file(value:string): void {
    const row = files.actions.find(entry => entry.value === value);
    if (!row || row.disabled) return;
    if (row.kind === "branch") { navigate(value); return; }
    const target = tools.target();
    if (!target) return;
    handoff.current = true;
    execute(value, target);
    close();
  }
  /** @param value - Source formatting action. Lists commit immediately while formatting stays open. */
  function format(value:string): void {
    notify(tools.format(value, locale));
    if (panel === "list") { close(); editor.focus(); }
  }
  const directory = panel === "files" || panel === "format";
  return <>
    <QuireToolbar label={text.toolbar} context={context} renderers={renderers} items={toolbar.items} mode="mobile"
      align="center" variant="plain" preserveFocus overflowPortalTarget={portal} overflowRestoreFocus={!handoff.current}
      onOverflowContentElementChange={node => {
        setExtra(node);
        if (!node && handoff.current && !requested.current && tools.owns()) editor.focus();
      }}
      onOverflowOpenChange={(open, entry) => {
        setOverflow(open);
        if (open) {
          close(); trigger.current = entry; handoff.current = false; tools.begin();
        } else if (!requested.current) tools.close();
      }}
      onExecute={event => {
        const value = event.source === "custom" && typeof event.payload === "string" ? event.payload : event.value;
        if (!isMdDockPanel(value)) {
          const target = overflow ? tools.target() : editor.captureTarget();
          if (!target) return;
          handoff.current = overflow;
          toolbar.execute(editor, value, action => execute(action === "comments" ? "comments-panel" : action, target));
          close();
          return;
        }
        if (!overflow) {
          const node = event.nativeEvent?.target as HTMLElement | undefined;
          trigger.current = node?.closest("button") ?? null;
          tools.begin();
        }
        requested.current = true;
        handoff.current = overflow;
        if (value === "list") setPoint(mobileListPoint(trigger.current));
        setPanel(value);
      }}/>
    {(panel === "insert" || panel === "image") && <MobileInsertion editor={editor} entry={() => trigger.current} onSurface={setTask}
      initial={panel === "image" ? "image" : undefined} mentions={mentions} insert={insert} execute={execute} close={close}/>}
    <QuireTaskPanel title={panel === "format" ? text.format : files.group?.label ?? text.importExport}
      presentation="bottom" open={directory} anchorEl={() => trigger.current} portalTarget={portal} restoreFocus={!handoff.current}
      finalFocusEl={() => tools.finalFocus(trigger.current)} onContentElementChange={setTask}
      onOpenChange={open => { if (!open) close(); }} canGoBack={!!files.group} onBack={() => navigate("")}>
      {panel === "format" ? <>
        <QuireToolbar mode="mobile" label={text.selection} variant="plain" overflow="visible" preserveFocus
          items={tools.selection(locale)} onExecute={event => tools.select(event.value)}/>
        {mobileFormatRows(entries, locale).map(row =>
          <QuireToolbar key={row.label} mode="mobile" label={row.label} variant="plain" align="center" overflow="visible"
            preserveFocus items={row.items} onExecute={event => format(event.value)} />)}
        {feedback && <p role="status" className="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{feedback}</p>}
      </> : <QuireActionDirectory actions={files.actions} onActivate={file} renderIcon={action => {
        const kind = files.icons.get(action.value);
        return files.icons.has(action.value) ? <QuireFileIcon kind={kind} size={16}/> : action.icon && <QuireIcon name={action.icon}/>;
      }}/>}
    </QuireTaskPanel>
    <QuireThemeProvider surface={false} overrides={mobileFloatingTheme}>
      <QuirePopoverRoot open={panel === "list"} placement="top" restoreFocus={false} onOpenChange={open => { if (!open) close(); }}>
        <QuirePopoverAnchor><span className="md-mobile-list-anchor" style={point}/></QuirePopoverAnchor>
        {panel === "list" && <QuirePopoverContent portalTarget={portal} showArrow={false} width="auto" padding="none" className="md-mobile-toolbar-panel">
          <QuireToolbar label={text.blocks} items={mobileListItems(entries)} mode="mobile" variant="elevated" overflow="visible"
            preserveFocus onExecute={event => format(event.value)}/>
        </QuirePopoverContent>}
      </QuirePopoverRoot>
    </QuireThemeProvider>
  </>;
}
