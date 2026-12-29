/**
 * @param widths - Occupied widths of visible properties, in CSS pixels.
 * @param room - Scrollable viewport after the two fixed arrows.
 * @param gap - Minimum space between adjacent controls.
 * @returns Rows of complete fields, balancing adjacent rows to avoid a lone trailing button.
 */
export function fieldPages(widths: number[], room: number, gap: number) {
  const pages = [{ start: 0, width: 0 }];
  for (const [index, width] of widths.entries()) {
    const last = pages[pages.length - 1]!;
    if (last.width && last.width + gap + width > room) pages.push({ start: index, width });
    else last.width += width + (last.width ? gap : 0);
  }
  for (let i = pages.length - 1; i > 0; i--) {
    const page = pages[i]!, before = pages[i - 1]!;
    while (page.start > before.start + 1) {
      const move = widths[page.start - 1]! + gap;
      if (page.width + move >= before.width || page.width + move > room) break;
      before.width -= move;
      page.width += move;
      page.start--;
    }
  }
  return pages;
}

/**
 * Snap the native viewport to complete control groups. Only actual field widths
 * contribute to overflow, so wider views can always lose the arrows again.
 * @param row - Current property controls.
 * @param viewport - Owned by QuireToolbar or the DOM-only adapter.
 * @param full - Width without the arrows.
 * @returns Whether a second page is needed.
 */
export function pageFields(row: HTMLElement, viewport: HTMLElement, full: number): boolean {
  const room = viewport.clientWidth;
  if (!room) return false;
  const controls = Array.from(row.children) as HTMLElement[];
  const visible = controls.filter(el => el.offsetWidth && !el.classList.contains("qk-board-style-anchor"));
  const widths = visible.map(el => el.getBoundingClientRect().width);
  const gap = 2;
  const natural = widths.reduce((sum, w) => sum + w + gap, -gap);
  const overflows = natural > full + 1;
  const pages = overflows && room < full ? fieldPages(widths, room, gap) : [];
  if (!pages.length && !row.querySelector("[data-page-start]")) return overflows;
  // Batch writes after measurement. The snap point includes the leading margin.
  for (const item of controls) {
    item.style.removeProperty("--board-before");
    item.style.removeProperty("--board-after");
    item.removeAttribute("data-page-start");
  }
  for (const [index, page] of pages.entries()) {
    const first = visible[page.start]!;
    const last = visible[(pages[index + 1]?.start ?? visible.length) - 1]!;
    const pad = Math.max(0, (room - page.width) / 2);
    first.setAttribute("data-page-start", "");
    first.style.setProperty("--board-before", (index ? pad - gap : pad) + "px");
    last.style.setProperty("--board-after", pad + "px");
  }
  return overflows;
}
