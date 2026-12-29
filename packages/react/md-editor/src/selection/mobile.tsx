import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { bindMobileSelection, bindMobileTask, createMobileClipboard, mobileClipboardMessage, mobileClipboardStatusClass,
  mobileClipboardTools, mobileFloatingTheme, mobileSelectionActionsVisible, runMobileSelection, type MobileClipboardState,
  type MdSelectionAction } from "@quirekit/md-editor/controls";
import { QuireButton, QuireField, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuireTaskPanel, QuireTextarea,
  QuireThemeProvider, QuireToolbar } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";

/**
 * @param props - Owner-local selection actions, portal and available comment command.
 * @returns The shared resting-selection strip and optional manual paste task.
 */
export function MobileSelection({editor, root, fixed, panel, portal, actions, comment}: {
  editor: MsfeEditor; root: RefObject<HTMLElement | null>; fixed: boolean;
  panel: RefObject<HTMLElement | null>; portal: RefObject<HTMLElement | null>;
  actions: readonly MdSelectionAction[] | undefined; comment: (() => void) | undefined;
}) {
  const {locale, text} = useMdControls();
  const [position, setPosition] = useState<{left:string;top:string} | null>(null);
  const [state, setState] = useState<MobileClipboardState>({busy:false, fallback:false, error:""});
  const [surface, setSurface] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState("");
  const session = useRef<ReturnType<typeof createMobileClipboard> | null>(null);
  useLayoutEffect(() => {
    let mounted = true, previous = editor.state;
    const clipboard = createMobileClipboard(() => editor, () => mounted, next => {
      if (mounted) setState(next);
    });
    session.current = clipboard;
    const geometry = bindMobileSelection(editor, () => mounted, setPosition);
    // No document serialization or unconditional layout during typing. Only accepted selection
    // changes, visible command effects and active clipboard work can affect the resting toolbar.
    const stop = editor.subscribeState({
      select: value => value,
      change: next => {
        const old = previous;
        previous = next;
        const selection = old.selection !== next.selection;
        clipboard.validate(old.doc !== next.doc || selection || old.readOnly !== next.readOnly);
        if ((!old.selection.main.empty || !next.selection.main.empty)
          && (selection || mobileSelectionActionsVisible(old) !== mobileSelectionActionsVisible(next))) geometry.schedule();
      }
    });
    return () => {
      mounted = false; session.current = null;
      stop(); geometry.dispose(); clipboard.cancel();
    };
  }, [editor]);
  useLayoutEffect(() => {
    if (!state.fallback) return;
    setDraft("");
    panel.current = surface;
    const task = bindMobileTask(editor, surface, root.current, fixed);
    const stop = task && editor.subscribeState({select:value => value.selection, change:task.schedule});
    return () => { stop?.(); task?.dispose(); if (panel.current === surface) panel.current = null; };
  }, [editor, fixed, panel, root, state.fallback, surface]);
  const open = !!position && !state.busy && !state.fallback && !editor.state.selection.main.empty && mobileSelectionActionsVisible(editor.state);
  const error = mobileClipboardMessage(locale, state.error);
  const target = portal.current ?? editor.element.ownerDocument.body;
  /** @param value - Current user-selected command, guarded by the same session as the source range. */
  function execute(value: string) {
    if (open && session.current) runMobileSelection(editor, value, actions, () => comment?.(), session.current.execute);
  }
  return <>
    <QuireThemeProvider surface={false} overrides={mobileFloatingTheme}>
      <QuirePopoverRoot open={open} placement="top-start" autoFocus={false} restoreFocus={false} closeOnInteractOutside={false}>
        <QuirePopoverAnchor><span className="md-mobile-selection-anchor" style={position ?? undefined}/></QuirePopoverAnchor>
        {open && <QuirePopoverContent portalTarget={target} width="auto" padding="none" showArrow={false}
          className="md-mobile-selection-actions md-mobile-toolbar-panel" data-md-selection-actions="" onContextMenu={event => event.preventDefault()}>
          <QuireToolbar label={locale === "en" ? "Selection actions" : "选区操作"} items={mobileClipboardTools(editor, locale, !!comment, actions)}
            mode="mobile" variant="elevated" overflow="visible" preserveFocus onExecute={event => execute(event.value)}/>
          {error && <p role="status" className={mobileClipboardStatusClass}>{error}</p>}
        </QuirePopoverContent>}
      </QuirePopoverRoot>
    </QuireThemeProvider>
    {(state.fallback || surface) && <QuireTaskPanel open={state.fallback} title={text.paste} presentation="bottom" anchorEl={() => editor.element}
      restoreFocus={false} portalTarget={target} onOpenChange={visible => { if (!visible) session.current?.cancel(); }} onContentElementChange={setSurface}
      footer={<><QuireButton variant="ghost" onClick={() => session.current?.cancel()}>{text.cancel}</QuireButton>
        <QuireButton disabled={!draft} onClick={() => session.current?.paste(draft)}>{text.paste}</QuireButton></>}>
      <QuireField label={text.pasteText} description={text.pasteHint} invalid={!!error} errorText={error} width="100%" data-qk-not-prose="">
        {({controlProps}) => <QuireTextarea {...controlProps} value={draft} onValueChange={setDraft} placeholder={text.pasteHint} rows={4} width="100%"/>}
      </QuireField>
    </QuireTaskPanel>}
  </>;
}
