import { autoUpdate, computePosition, flip, offset, shift, size } from '@floating-ui/dom';
/**
 * @param content - Mounted inline navigation popup.
 * @param props - Choose side, grid or description width.
 * @returns Release the bounds observer when the panel closes.
 */
export function positionNavigationContent(content: HTMLElement, props: { side: boolean; grid: boolean; rich: boolean }) {
  const triggerElement = content.ownerDocument.getElementById(content.getAttribute('aria-labelledby') ?? '');
  if (!triggerElement) return;
  const root = triggerElement.closest<HTMLElement>('[data-scope=navigation-menu][data-part=root]');
  const bar = root?.querySelector<HTMLElement>(':scope > [data-part=list]');
  const anchor = props.grid && bar ? bar : triggerElement;
  let active = true;
  const stop = autoUpdate(anchor, content, () => {
    const availableWidth = content.ownerDocument.documentElement.clientWidth - 16;
    const desiredWidth = props.side ? 240 : props.grid ? Math.min(768, root?.clientWidth ?? 768) : props.rich ? 384 : 240;
    content.style.width = `${Math.max(0, Math.min(desiredWidth, availableWidth))}px`;
    void computePosition(anchor, content, {
      placement: props.side ? (getComputedStyle(anchor).direction === 'rtl' ? 'left-start' : 'right-start') : 'bottom-start',
      strategy: 'fixed',
      middleware: [offset(8), flip({ padding: 8 }), shift({ padding: 8 }), size({
        padding: 8,
        apply({ availableHeight, elements }) {
          elements.floating.style.maxHeight = `${Math.max(0, Math.min(availableHeight, content.ownerDocument.defaultView!.innerHeight * 0.7, 432))}px`;
        }
      })]
    }).then(({ x, y }) => {
      if (active) Object.assign(content.style, { left: `${x}px`, top: `${y}px`, visibility: 'visible' });
    });
  });
  return () => { active = false; stop(); content.style.visibility = 'hidden'; };
}
