import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom';
/**
 * @param input - Native editor sharing focus with the list.
 * @param element - Floating candidate list.
 * @returns Stop positioning and discard pending geometry.
 */
export function positionChatCandidates(input: HTMLTextAreaElement, element: HTMLElement) {
  const reference = input.closest<HTMLElement>('.qk-chat-composer__surface') ?? input;
  let active = true;
  const stop = autoUpdate(reference, element, () => {
    const viewport = reference.ownerDocument.documentElement.clientWidth;
    element.style.width = `${Math.max(0, Math.min(reference.getBoundingClientRect().width, viewport - 16))}px`;
    void computePosition(reference, element, {
      placement: 'top-start', strategy: 'fixed',
      middleware: [offset(6), flip({ fallbackPlacements: ['bottom-start'], padding: 8 }), shift({ padding: 8, crossAxis: true }), size({
        padding: 8,
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.max(0, Math.min(availableHeight, 256))}px`;
        }
      })]
    }).then(({ x, y, placement }) => {
      if (!active) return;
      Object.assign(element.style, { left: `${x}px`, top: `${y}px`, visibility: 'visible' });
      element.dataset.placement = placement;
    });
  });
  return () => { active = false; stop(); element.style.visibility = 'hidden'; };
}
