import type { ClassicEditorRenderContext, ClassicEditorSidebarSide } from "../../types";
import { classicEditorSidebarKey } from "../../runtime/ui/state";

/** Focus revisions already honored per side, keyed by the instance root. */
const honoredRevisions = new WeakMap<HTMLElement, Record<ClassicEditorSidebarSide, number>>();

/** Form controls a settings panel is edited through, preferred as the first focus target. */
const fieldSelector = "input:not([type=hidden]), select, textarea, [role=combobox], [contenteditable=true]";
/** Any other keyboard stop inside the panel. */
const focusableSelector = "button, a[href], [tabindex]:not([tabindex='-1'])";

/**
 * Moves focus into a sidebar panel when its side records a new focus request.
 * The first revision seen for an instance is only recorded, so remounting never takes focus.
 * @param root - Instance root identifying the shell.
 * @param side - Sidebar side being reconciled.
 * @param section - Rendered panel section on that side, if any.
 * @param context - Latest product context carrying the request revision.
 */
export function honorSidebarPanelFocus(
  root: HTMLElement,
  side: ClassicEditorSidebarSide,
  section: HTMLElement | undefined,
  context: ClassicEditorRenderContext
): void {
  const requested = context.ui.state[classicEditorSidebarKey(side)].focusRevision ?? 0;
  const honored = honoredRevisions.get(root) ?? { left: requested, right: requested, document: requested };
  honoredRevisions.set(root, honored);
  if (requested <= honored[side]) return;
  honored[side] = requested;
  if (section === undefined) return;
  const view = context.ownerDocument.defaultView;
  let frames = focusFrameBudget;
  // Panel bodies mount and lay out their controls a few frames after the section is attached.
  const attempt = (): void => {
    if (section.isConnected && !focusPanelSection(section) && --frames > 0) view?.requestAnimationFrame(attempt);
  };
  view?.requestAnimationFrame(attempt);
}

/** Frames a newly opened panel may take before its first control can receive focus. */
const focusFrameBudget = 10;

/**
 * Focuses the first field of a panel, else its first keyboard stop, skipping its header.
 * @param section - Connected panel section.
 * @returns Whether a control received focus.
 */
function focusPanelSection(section: HTMLElement): boolean {
  const header = section.firstElementChild;
  /** @param selector - Candidate selector. @returns First enabled, visible match outside the header. */
  const first = (selector: string) => [...section.querySelectorAll<HTMLElement>(selector)].find(element =>
    !header?.contains(element) && !element.matches(":disabled") && element.getClientRects().length > 0);
  const target = first(fieldSelector) ?? first(focusableSelector);
  target?.focus({ preventScroll: false });
  return target !== undefined && section.ownerDocument.activeElement === target;
}
