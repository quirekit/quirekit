import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { QuireButton, QuireCollapsible, QuireTextarea, useQuireNarrowLayout } from "@quirekit/ui-react";
import { mathEditorStatus, type MathUiText } from "@quirekit/math-ui/controls";
import type { MathInteractiveViewProps } from "./types";
import { VisualInput } from "./input";
import { FormulaToolbar } from "./palette/toolbar";

/** @param props - Borrowed editor and localized labels. @returns A formula session borrowing the host's history and selection. */
export function MathSurface({ editor, text, autofocus, onCancel, onCommitted, onDirtyChange }: MathInteractiveViewProps & { text: MathUiText }) {
  const id = useId(), m = text.messages;
  const [panel, mounted] = useState<HTMLElement | null>(null);
  const compact = useQuireNarrowLayout(panel, 520);
  const [chooser, open] = useState<string>();
  const state = useSyncExternalStore(editor.subscribe, editor.getSnapshot, editor.getSnapshot);
  const focus = useRef<() => void>(() => {});
  const owner = useRef<typeof editor | undefined>(editor);
  useLayoutEffect(() => {
    owner.current = editor;
    if (autofocus) focus.current();
    return () => { if (owner.current === editor) owner.current = undefined; };
  }, [editor, autofocus]);
  const dirty = useRef(false);
  useEffect(() => {
    if (dirty.current !== state.dirty) onDirtyChange?.(state.dirty);
    dirty.current = state.dirty;
  }, [state.dirty, onDirtyChange]);
  /** @returns Completes only while the borrowed session is still active. */
  async function submit(): Promise<void> {
    const result = await editor.commit();
    if (result.status === "committed" && owner.current === editor) onCommitted?.();
  }
  const disabled = state.busy || state.conflict || state.disabled || state.disposed || state.composing;
  const blocked = !state.canEdit || state.composing;
  return <section ref={mounted} className="qk-math-panel qk-layout-form" aria-label={m.panel} aria-busy={state.busy}>
    <FormulaToolbar text={text} editor={editor} focus={() => focus.current()} disabled={blocked}
      chooser={chooser} open={open} undo={!disabled && state.canUndo} redo={!disabled && state.canRedo} />
    <VisualInput editor={editor} text={text} state={state} focus={focus} suspended={!!chooser} />
    {compact ? <div className="qk-layout-row">{(["previous", "next"] as const).map(direction =>
      <QuireButton key={direction} variant="outline" disabled={blocked}
        onMouseDown={e => e.preventDefault()} onClick={() => { editor.move(direction); focus.current(); }}>
        {direction === "previous" ? m.previousSlot : m.nextSlot}
      </QuireButton>)}</div> : <span className="qk-math-panel__hint qk-layout-caption">{m.hint}</span>}
    <QuireCollapsible title={m.sourceOptional} variant="plain" size="sm" defaultOpen={!!state.diagnostic}>
      <QuireTextarea id={id} aria-label={m.source} value={state.draft} placeholder={m.source} disabled={disabled} invalid={!!state.diagnostic}
        maxLength={16384} rows={3} width="100%" aria-describedby={id + "-feedback"} onValueChange={value => editor.setLatex(value)} />
    </QuireCollapsible>
    <p id={id + "-feedback"} role="status">{mathEditorStatus(state, m)}</p>
    <div className="qk-math-panel__actions qk-layout-row">
      {state.conflict && <QuireButton size="sm" variant="outline" disabled={state.busy} onClick={() => editor.reload()}>{m.reload}</QuireButton>}
      <QuireButton size="sm" variant="text" disabled={state.busy || state.disposed} onClick={() => { editor.cancel(); onCancel?.(); }}>{m.cancel}</QuireButton>
      <QuireButton size="sm" variant="solid" color="primary" busy={state.busy} disabled={!state.canCommit} onClick={submit}>{m.confirm}</QuireButton>
    </div>
  </section>;
}
