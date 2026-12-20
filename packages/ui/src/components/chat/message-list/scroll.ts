import { captureAnchors, restoreAnchor } from './anchors';
import type { ChatScrollOptions, ReadingAnchor } from './types';

const followTolerance = 24;

/**
 * @param options - Native viewport and message order, supplied by the adapter.
 * @returns Reading policy, size observation and explicit positioning commands.
 */
export function createMessageListScroll(options: ChatScrollOptions) {
  let following = true;
  let latestBelow = false;
  let revealDistance = followTolerance;
  const nodes = new Map<string, HTMLElement>();
  let anchors: ReadingAnchor[] = [];
  let observer: ResizeObserver | undefined;
  let frame: number | undefined;
  let view: Window | null = null;
  let writtenTop: number | undefined;

  /** Report only policy transitions.
   * @param value - Next follow policy.
   */
  function setFollowing(value: boolean): void {
    if (following === value) return;
    following = value; options.onFollowingChange(value);
  }

  /** Record the actual reading position after scrolling or a content resize.
   * @param viewport - The same native viewport used for anchor corrections.
   * @returns Distance from the end, independent of button visibility.
   */
  function capture(viewport: HTMLElement): number {
    const range = viewport.scrollHeight - viewport.clientHeight;
    const gap = range - viewport.scrollTop;
    // A short conversation must still have a reachable jump target at its top.
    const below = gap > followTolerance && gap >= Math.min(revealDistance, range - 1);
    if (below !== latestBelow) {
      latestBelow = below;
      options.onLatestBelowChange(below);
    }
    anchors = captureAnchors(options.keys(), nodes, viewport);
    return gap;
  }

  /** Process real user/native scrolling without interpreting our own correction as intent. */
  function onScroll(): void {
    const viewport = options.viewport();
    // Hidden panels can report a zero scroll position before the next resize restores their geometry.
    if (!viewport?.clientHeight) return;
    const corrected = writtenTop !== undefined && Math.abs(viewport.scrollTop - writtenTop) <= 1;
    writtenTop = undefined;
    // Reconcile already captured this correction. A delayed scroll event may arrive after
    // another image resize; recapturing here would accept its displacement as user intent.
    if (corrected) return;
    setFollowing(capture(viewport) <= followTolerance);
  }

  /** Apply one geometry correction per frame, then refresh the surviving anchor. */
  function reconcile(): void {
    frame = undefined;
    const viewport = options.viewport();
    // Keep the last visible message and its offset until the retained viewport is measurable again.
    if (!viewport?.clientHeight) return;
    const before = viewport.scrollTop;
    if (following) viewport.scrollTop = viewport.scrollHeight;
    else restoreAnchor(anchors, nodes, viewport);
    if (viewport.scrollTop !== before) writtenTop = viewport.scrollTop;
    capture(viewport);
  }

  /** Coalesce content, viewport and key updates into the same layout pass. */
  function schedule(): void {
    if (frame === undefined && view) frame = view.requestAnimationFrame(reconcile);
  }

  /** Jump explicitly, restoring follow without moving keyboard focus. */
  function scrollToLatest(): void {
    setFollowing(true); anchors = [];
    if (frame !== undefined) { view?.cancelAnimationFrame(frame); frame = undefined; }
    reconcile();
  }

  /** Locate a host-owned message and suspend automatic following.
   * @param itemKey - Stable identity in the current session.
   * @returns Whether that key is currently mounted.
   */
  function scrollToMessage(itemKey: string): boolean {
    const viewport = options.viewport(); const node = nodes.get(itemKey);
    if (!viewport || !node) return false;
    setFollowing(false);
    viewport.scrollTop += node.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    writtenTop = viewport.scrollTop;
    capture(viewport); return true;
  }

  /** @param content - The inner element resized by streaming text and media. */
  function mount(content?: HTMLElement | null): void {
    const viewport = options.viewport();
    view = viewport?.ownerDocument.defaultView ?? null;
    // Read typography on layout changes, never in the scroll handler. A small
    // scroll suspends follow before the jump button needs to cover any text.
    observer = new ResizeObserver(() => {
      if (viewport && view) {
        const line = Number.parseFloat(view.getComputedStyle(viewport).lineHeight);
        revealDistance = Number.isFinite(line) ? Math.round(line * 3) : followTolerance;
      }
      schedule();
    });
    if (viewport) observer.observe(viewport);
    if (content) observer.observe(content);
    schedule();
  }

  /** @param sessionChanged - Previous conversation positions never carry over to a new session. */
  function update(sessionChanged = false): void {
    if (sessionChanged || !options.keys().length) {
      anchors = [];
      writtenTop = undefined;
      setFollowing(true);
    }
    schedule();
  }

  /** Stop observing; each adapter owns the lifecycle of its registered item nodes. */
  function dispose(): void {
    observer?.disconnect();
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    frame = undefined;
    view = null;
  }

  return { mount, update, dispose, nodes, onScroll, scrollToLatest, scrollToMessage };
}
