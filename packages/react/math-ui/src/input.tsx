import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatMathSlotLabel, mathSlotLabelsEn, mathSlotLabelsZh, type MathEditor, type MathEditorSnapshot } from "@quirekit/math";
import { bindMathEditor, type MathBrowserBinding, type MathBrowserSnapshot } from "@quirekit/math/browser";
import { mathRectStyle, measureMathSize, type MathUiText } from "@quirekit/math-ui/controls";
import { CommandMenu } from "./palette/gallery";

/** @param props - Borrowed formula editor and mounted layout. @returns A native composition capture and browser-projected caret. */
export function VisualInput({ editor, text, state, suspended, focus }: {
  editor: MathEditor; text: MathUiText; state: MathEditorSnapshot; suspended: boolean; focus: { current: () => void };
}) {
  const surface = useRef<HTMLDivElement>(null), capture = useRef<HTMLDivElement>(null), graphic = useRef<HTMLDivElement>(null);
  const binding = useRef<MathBrowserBinding | undefined>(undefined);
  const paused = useRef(suspended);
  const [size, resize] = useState<number>();
  const [browser, publish] = useState<MathBrowserSnapshot>({ geometry: [], overlay: { selected: [] }, dragging: false, measurements: 0, pointerUpdates: 0 });
  const { layout, ready, layouts, error, pending } = state.presentation;
  // A new SVG is needed only when the core produces a new layout, never for caret-only updates.
  const image = useMemo(() => ({ __html: layout?.svg ?? "" }), [layout]);
  useLayoutEffect(() => { paused.current = suspended; }, [suspended]);
  useLayoutEffect(() => {
    const current = bindMathEditor({ editor, surface: surface.current!, input: capture.current!,
      graphic: () => graphic.current?.firstElementChild, suspended: () => paused.current });
    binding.current = current;
    focus.current = () => current.focus();
    publish(current.getSnapshot());
    const unsubscribe = current.subscribe(publish);
    return () => { unsubscribe(); current.destroy(); binding.current = undefined; focus.current = () => {}; };
  }, [editor, focus]);
  useLayoutEffect(() => {
    const element = surface.current!, width = layout?.width;
    if (!width) return;
    const measure = () => resize(measureMathSize(element, width));
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [layout?.width]);
  // Confirm only the layout whose graphic has actually reached this browser surface.
  useLayoutEffect(() => { binding.current?.setRenderedLayout(layout); }, [editor, layout, ready]);
  const decorated = (state.focused || state.commandOpen || suspended) && state.canEdit;
  const { active, caret, selected } = browser.overlay;
  const position = mathRectStyle(browser.inputAnchor);
  const slot = state.slots.find(item => item.id === state.selection.focus.slot);
  const activeLabel = slot ? formatMathSlotLabel(slot, text.locale === "en" ? mathSlotLabelsEn : mathSlotLabelsZh) : "";
  const cursor = state.focused && state.canEdit && caret;
  return <div ref={surface} className={["qk-math-input", state.focused && "is-focused", !state.canEdit && "is-disabled"].filter(Boolean).join(" ")}
    data-ready={ready} data-layouts={layouts} data-measurements={browser.measurements} data-pointer-updates={browser.pointerUpdates} aria-busy={pending}>
    <div ref={graphic} className="qk-math-input__math" style={size ? { fontSize: size } : undefined} dangerouslySetInnerHTML={image} />
    <div className="qk-math-overlay" aria-hidden="true">
      {decorated && active && <span className="qk-math-overlay__slot" style={mathRectStyle(active)} data-math-active-slot={state.selection.focus.slot} />}
      {decorated && selected.map((box, index) => <span key={index} className="qk-math-overlay__selection" style={mathRectStyle(box)} data-math-selected="true" />)}
      {cursor && !selected.length && <span key={JSON.stringify(state.selection)} className={state.composing ? "qk-math-input__caret is-composing" : "qk-math-input__caret"} style={mathRectStyle(cursor)} />}
      {cursor && state.preedit && <span className="qk-math-input__preedit" style={mathRectStyle(cursor)}>{state.preedit}</span>}
    </div>
    <div ref={capture} className="qk-math-input__capture" role="textbox" aria-label={text.messages.input} aria-multiline="true"
      contentEditable="plaintext-only" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
    {state.commandOpen && state.canEdit && <div className="qk-math-input__menu-anchor" style={{ left: position?.left ?? 0, top: "calc(" + (position?.top ?? "0px") + " + 32px)" }}>
      <CommandMenu editor={editor} text={text} focus={() => focus.current()} />
    </div>}
    <span className="qk-math-input__role qk-layout-caption" aria-live="polite">{error ? text.messages.unrenderableInput : activeLabel}</span>
  </div>;
}
