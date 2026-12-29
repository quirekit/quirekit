import { EditorView } from "@quirekit/cm-view";
import { sourceInputHasFocus, readSourcePresentation, type MsfeEditor } from "@quirekit/msfe-core";

/**
 * Retain the existing CM caret as a passive position hint when editor chrome receives focus.
 * @param editor - Mounted document and input owner.
 * @returns Cleanup for the exact owner and its native event realm.
 */
export function bindMdRetainedSelection(editor: MsfeEditor): () => void {
  const { element } = editor;
  const view = EditorView.findFromDOM(element), doc = element.ownerDocument, win = doc.defaultView;
  if (!view || !win) return () => {};
  const { dom, contentDOM } = view;
  /** @returns Whether the current presentation may show an editing caret. */
  const enabled = () => !editor.state.readOnly && editor.mode !== "locked";
  let seen = enabled() && sourceInputHasFocus(view);
  let composing = view.composing, windowActive = doc.hasFocus(), lifetime = editor.documentScope;

  /** External tools retain the source caret. Embedded interactive content owns its own focus. */
  function refresh(): void {
    if (lifetime !== editor.documentScope) { lifetime = editor.documentScope; seen = false; }
    const isolated = element.hasAttribute("data-msfe-input-proxy");
    const active = (dom.getRootNode() as Document | ShadowRoot).activeElement;
    const embedded = active !== contentDOM && !!active && contentDOM.contains(active);
    const visible = seen && !embedded && enabled() && (!composing || isolated) && (isolated || windowActive && doc.hasFocus());
    if (element.hasAttribute("data-md-retained-selection") !== visible) element.toggleAttribute("data-md-retained-selection", visible);
  }
  /** A new document earns a hint only after the source owner has actually taken focus. */
  function focus(): void { if (enabled() && sourceInputHasFocus(view!)) seen = true; refresh(); }
  /** @param event - Native preedit boundary. Do not transfer focus while text is uncommitted. */
  function composition(event: Event): void { composing = event.type === "compositionstart"; refresh(); }
  /** @param event - Owner-window activation independent of editor blur. */
  function windowFocus(event: Event): void { windowActive = event.type === "focus"; refresh(); }

  // Read only bounded state flags. Neither a typing transaction nor a caret move requires new geometry.
  const stop = editor.subscribeState({
    select: state => ({ owner:editor.documentScope, disabled:state.readOnly || editor.mode === "locked",
      composing:readSourcePresentation(state).composing, focused:sourceInputHasFocus(view) }),
    equal: (a,b) => a.owner === b.owner && a.disabled === b.disabled && a.composing === b.composing && a.focused === b.focused,
    change:focus,
  });
  dom.addEventListener("focusin", focus); dom.addEventListener("focusout", refresh);
  contentDOM.addEventListener("compositionstart", composition); contentDOM.addEventListener("compositionend", composition);
  win.addEventListener("focus", windowFocus); win.addEventListener("blur", windowFocus);
  refresh();
  return () => {
    stop(); element.removeAttribute("data-md-retained-selection");
    dom.removeEventListener("focusin", focus); dom.removeEventListener("focusout", refresh);
    contentDOM.removeEventListener("compositionstart", composition); contentDOM.removeEventListener("compositionend", composition);
    win.removeEventListener("focus", windowFocus); win.removeEventListener("blur", windowFocus);
  };
}
