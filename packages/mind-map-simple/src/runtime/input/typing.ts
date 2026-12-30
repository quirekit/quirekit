import type { SimpleInstance, SimpleNode } from "../../vendor/types";
import { alignSimpleInputText } from "../../vendor/text/align";
import { revealMindMapGeometry } from "./navigation";
import { MIND_MAP_TYPING_ATTRIBUTE, isMindMapFoldKey } from "./target";
import type { MindMapTypingBinding, MindMapTypingOptions } from "./types";

/**
 * Lets typing on a selected topic replace its text. The topic's own text input holds keyboard focus
 * while it waits, because an input method composes its first character only in a control that was
 * already focused; opening the input from the key press would lose or misplace that character.
 * @param mount - Instance-owned focus boundary.
 * @param instance - Renderer whose text editor adopts the waiting input.
 * @param options - Permission and pending-work checks.
 * @returns Pending-text flush and listener ownership.
 */
export function bindMindMapTyping(mount: HTMLElement, instance: SimpleInstance, options: MindMapTypingOptions): MindMapTypingBinding {
  const owner = mount.ownerDocument, view = owner.defaultView!, edit = instance.renderer.textEdit;
  const abort = new AbortController();
  const input = edit.textEditNode = createTopicInput(owner);
  let pressing = false, composing = false, aligning = false;
  mount.append(input);

  /** @returns Whether the input waits for the first character. */
  function waiting(): boolean { return input.hasAttribute(MIND_MAP_TYPING_ATTRIBUTE); }
  /** @returns Whether text typed during a structural change still has to reach its topic. */
  function pending(): boolean { return waiting() && (composing || input.textContent !== ""); }
  /** @returns The one topic that typing would rename. */
  function topic(): SimpleNode | undefined {
    const nodes = instance.renderer.activeNodeList;
    return nodes.length === 1 && !mount.inert && !options.readOnly() && !edit.getCurrentEditNode() ? nodes[0] : undefined;
  }
  /** Stops waiting without changing where focus belongs. */
  function rest(): void {
    if (!waiting()) return;
    input.removeAttribute(MIND_MAP_TYPING_ATTRIBUTE);
    input.style.display = "none"; input.textContent = "";
  }
  /** @param node - Selected topic. Candidate windows open at the caret, so keep it over the topic without reading layout. */
  function place(node: SimpleNode): void {
    const { x, y, scale } = instance.view;
    input.style.left = `${Math.max(0, Math.min(instance.width - 1, x + node.left * scale))}px`;
    input.style.top = `${Math.max(0, Math.min(instance.height - 24, y + node.top * scale))}px`;
  }
  /** Matches the waiting input to the current selection, only while the canvas itself has focus. */
  function sync(): void {
    const active = owner.activeElement;
    if (pressing || pending() || (active !== mount && !(active === input && waiting()))) return;
    const node = topic();
    if (!node) {
      if (active === input) mount.focus({ preventScroll: true });
      rest(); return;
    }
    if (!waiting()) { input.setAttribute(MIND_MAP_TYPING_ATTRIBUTE, ""); input.textContent = ""; input.style.display = "block"; }
    place(node);
    if (active !== input) input.focus({ preventScroll: true });
  }
  /**
   * Turns the waiting input into the topic's visible text editor. Its content and selection stay
   * untouched: changing either would cancel a composition that has already started.
   * @param node - Topic being renamed.
   */
  function adopt(node: SimpleNode): void {
    const text = node._textData.node, { scale } = instance.view;
    text.show();
    const rect = text.node.getBoundingClientRect();
    text.hide();
    instance.emit("before_show_text_edit");
    edit.currentNode = node;
    input.removeAttribute(MIND_MAP_TYPING_ATTRIBUTE);
    node.style.domText(input, scale);
    Object.assign(input.style, { display: "block", zIndex: "3000", lineHeight: "normal", transform: "translateY(0)",
      minWidth: `${rect.width + 10}px`, minHeight: `${rect.height}px`, maxWidth: `${instance.opt.textAutoWrapWidth * scale}px`,
      left: `${Math.floor(rect.left)}px`, top: `${Math.floor(rect.top)}px` });
    edit.setIsShowTextEdit(true);
    aligning = true;
    if (input.textContent) typed();
  }
  /** Aligns the first character over the canvas text it replaces, then follows the vendor's live layout. */
  function typed(): void {
    if (waiting() || !edit.getCurrentEditNode()) return;
    if (aligning && input.textContent) {
      aligning = false;
      alignSimpleInputText(input, { left: Number.parseFloat(input.style.left), top: Number.parseFloat(input.style.top) });
    }
    edit.emitTextChangeEvent();
  }
  /** Starts renaming the selected topic, or keeps the text until the running command selects its topic. */
  function begin(): void {
    const node = topic();
    if (!waiting() || options.busy() || !node) return;
    revealMindMapGeometry(instance, node); adopt(node);
  }
  const show = edit.showEditTextBox;
  /** @param request - Vendor request to open the input, after a new topic's layout settled. */
  edit.showEditTextBox = function showInput(request: unknown): void {
    if (pending()) { adopt((request as { /** Edited topic. */ node: SimpleNode }).node); return; }
    if (waiting()) { input.removeAttribute(MIND_MAP_TYPING_ATTRIBUTE); input.textContent = ""; }
    show.call(edit, request);
  };
  const capture = { capture: true, signal: abort.signal };
  mount.addEventListener("focus", sync, { signal: abort.signal });
  // A press moves focus and the native selection itself; wait until it ends.
  mount.addEventListener("pointerdown", () => { pressing = true; }, capture);
  /** Resumes waiting once the press has settled its selection. */
  const release = (): void => { if (pressing) { pressing = false; view.setTimeout(() => { if (!abort.signal.aborted) sync(); }); } };
  view.addEventListener("pointerup", release, capture);
  view.addEventListener("pointercancel", release, capture);
  mount.addEventListener("keydown", () => { const node = waiting() && !composing ? topic() : undefined; if (node) place(node); }, capture);
  mount.addEventListener("compositionstart", event => { if (event.target === input && waiting()) { composing = true; begin(); } }, capture);
  mount.addEventListener("compositionend", event => { if (event.target === input) composing = false; }, capture);
  mount.addEventListener("beforeinput", event => {
    if (event.target !== input || !waiting()) return;
    // Some keyboards commit punctuation without a usable keydown. Only
    // intercept a single direct keystroke in the waiting field, never IME preedit.
    if (!composing && !event.isComposing && event.cancelable && event.inputType === "insertText"
      && isMindMapFoldKey(event.data) && !pending() && topic()) {
      event.preventDefault(); options.fold(); return;
    }
    // Only text belongs here; formatting, drops and deletion have canvas meanings or none.
    if (event.inputType === "insertText" || event.inputType === "insertCompositionText") begin();
    else if (!composing) event.preventDefault();
  }, capture);
  input.addEventListener("input", typed, { signal: abort.signal });
  instance.on("node_active", sync);
  instance.on("mode_change", sync);
  return {
    flush(): void { if (pending()) begin(); else if (!options.busy()) sync(); },
    dispose(): void {
      abort.abort(); edit.showEditTextBox = show;
      instance.off("node_active", sync); instance.off("mode_change", sync);
    },
  };
}

/** @param owner - Document of the mount. @returns The text input the vendor would otherwise create on first use. */
function createTopicInput(owner: Document): HTMLElement {
  const input = owner.createElement("div");
  input.className = "smm-node-edit-wrap";
  input.contentEditable = "true";
  input.style.cssText = "display:none;position:fixed;box-sizing:border-box;padding:3px 5px;margin:-3px 0 0 -5px;outline:none;word-break:break-all;line-break:anywhere;";
  // The renderer treats bubbling presses as clicks on the canvas and would close the input.
  for (const name of ["keyup", "click", "mousedown"]) input.addEventListener(name, event => event.stopPropagation());
  return input;
}
