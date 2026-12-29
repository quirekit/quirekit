import { EditorSelection, type EditorState, type Text } from "@quirekit/cm-state";
import { EditorView } from "@quirekit/cm-view";
import { syntaxTree } from "@quirekit/cm-language";
import type { Tree } from "@lezer/common";
import { requestMarkdownParse } from "@quirekit/msfe-core";
import { findMdOutlineHeading } from "./active";
import { readMdOutline } from "./entries";
import type { MdOutlineEntry } from "./types";
import type { MsfeEditor } from "@quirekit/msfe-core";
/** Quiet period before edited headings are reread; typing shifts every later heading. */
const editSettleMs = 300;
/** Quiet period after outline navigation, so its own scroll cannot reselect a passed heading. */
const navigationSettleMs = 400;

/** @param left - Previous entries. @param right - Fresh entries. @returns Whether ids (source starts), levels and text all match. */
function sameEntries(left: readonly MdOutlineEntry[], right: readonly MdOutlineEntry[]): boolean {
  return left.length === right.length && left.every((entry, index) => {
    const other = right[index]!;
    return entry.id === other.id && entry.level === other.level && entry.text === other.text;
  });
}

/**
 * Keeps the outline entries current and highlights the heading that owns the reading line.
 *
 * Work bound: transactions only compare document and tree identity; entries are reread once
 * edits pause. Scrolls schedule one frame, which binary-searches the sorted headings through
 * CodeMirror's height map, so offscreen virtualized headings need no DOM. While the outline
 * is not presented, nothing is read and the next presentation refreshes once.
 *
 * @param editor - Mounted source owner.
 * @param untitled - Fallback for headings with no visible text.
 * @param readingLine - Absolute y of the first visible line of text.
 * @param change - Heading list and current selection observer.
 * @returns Navigation and a disposer that cancels all queued work.
 */
export function trackMdOutline(editor: MsfeEditor, untitled: string, readingLine: () => number,
  change: (entries: readonly MdOutlineEntry[], active: string | undefined) => void) {
  let entries: readonly MdOutlineEntry[] = [], active: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined, frame: number | undefined, pausedUntil = 0;
  let readDoc: Text | undefined, readTree: Tree | undefined, scroller: Element | undefined;

  /** @returns Mounted view of the current editor, if any. */
  function view(): EditorView | null {
    return editor ? EditorView.findFromDOM(editor.element) : null;
  }

  /** Rereads entries from the accepted parse; an incomplete parse keeps the previous outline. */
  function refresh(): void {
    timer = undefined;
    const next = readMdOutline(editor, untitled);
    if (!next) { requestMarkdownParse(editor.state); return; }
    if (!sameEntries(entries, next)) { entries = next; change(entries, active); }
    schedule();
  }

  // Phase 1: source changes. Identity checks per transaction; one reread per edit pause.
  /** @param state - Latest accepted source state. */
  function update(state: EditorState): void {
    const doc = state.doc, parsed = syntaxTree(state);
    if (doc === readDoc && parsed === readTree) return;
    const initial = readDoc === undefined || !entries.length;
    readDoc = doc; readTree = parsed;
    if (timer) clearTimeout(timer);
    if (initial) refresh(); else timer = setTimeout(refresh, editSettleMs);
  }
  const stop = editor.subscribeState({ select: state => state, change: update });
  update(editor.state);

  /** Phase 2: one geometry read per frame against the client-space reading line. */
  function measure(): void {
    frame = undefined;
    const current = view();
    if (!current || performance.now() < pausedUntil || !entries.length) return;
    const length = current.state.doc.length, box = scroller ?? current.dom.ownerDocument.scrollingElement;
    const topOf = (from: number): number => current.documentTop + current.lineBlockAt(Math.min(from, length)).top;
    // Trailing headings can never reach the reading line; at the end, the last one in view owns it.
    const atEnd = !!box && box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 8;
    const line = atEnd ? (box === current.dom.ownerDocument.scrollingElement ? current.dom.ownerDocument.defaultView!.innerHeight : box.getBoundingClientRect().bottom) - 1 : readingLine();
    const id = findMdOutlineHeading(entries, topOf, line);
    if (id !== undefined && id !== active) { active = id; change(entries, active); }
  }

  /** Coalesces scroll and resize bursts into at most one measurement per frame. */
  function schedule(): void {
    if (frame === undefined && typeof requestAnimationFrame === "function") frame = requestAnimationFrame(measure);
  }

  /** @param event - Any scroll in the owner document; only ancestors of the editor are tracked. */
  function scrolled(event: Event): void {
    const current = view(), target = event.target;
    if (!current) return;
    if (target === current.dom.ownerDocument) scroller = undefined;
    else if (target instanceof Element && target.contains(current.dom)) scroller = target;
    else return;
    schedule();
  }

  const doc = editor.element.ownerDocument, win = doc.defaultView;
  doc.addEventListener("scroll", scrolled, { capture: true, passive: true });
  win?.addEventListener("resize", schedule, { passive: true });

  /** @param id - Outline entry chosen by the user. */
  function navigate(id: string): void {
    const entry = entries.find(item => item.id === id);
    if (!entry) return;
    active = id; change(entries, active); pausedUntil = performance.now() + navigationSettleMs;
    // Selecting inside a collapsed section unfolds it through the heading feature.
    editor.setSelection(EditorSelection.single(entry.from)); editor.scrollTo(entry.from); editor.focus();
  }

  /** Release subscriptions and all delayed layout work when the outline is hidden. */
  function dispose(): void {
    stop();
    doc.removeEventListener("scroll", scrolled, { capture: true });
    win?.removeEventListener("resize", schedule);
    if (timer) clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);
  }
  return { navigate, dispose };
}
