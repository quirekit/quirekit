import type { ArrowOptions, LineEndSize } from '@quirekit/office-kit-pptx';

/**
 * @param size - DrawingML marker dimension, medium when absent.
 * @returns Span in stroke widths measured on filled PowerPoint line ends.
 */
function span(size: LineEndSize | undefined): number {
  return size === 'sm' ? 2 : size === 'lg' ? 5 : 3;
}

/**
 * @param id - Unique identifier from the slide renderer.
 * @param end - Line-end type and optional transverse and longitudinal sizes.
 * @param color - Resolved colour at this end of the line.
 * @param start - Whether to reverse the marker at the start of the path.
 * @param limit - Maximum shaft inset in stroke widths, zero for untrimmed paths.
 * @returns SVG definition, marker reference and the corresponding shaft inset in stroke widths.
 */
export function buildArrowMarker(
  id: string,
  end: ArrowOptions,
  color: string,
  start: boolean,
  limit: number,
) {
  // The marker's x axis follows the path. Only oval and diamond markers straddle the endpoint.
  let w = span(end.length);
  let h = span(end.width);
  let anchor = w;
  let inset = 0;
  let body = '';
  switch (end.type) {
    case 'arrow': {
      // In an open head the two round caps and the outer miter extend past the arm centrelines.
      const run = end.length === 'lg' ? 4.5 : w;
      const rise = end.width === 'lg' ? 2.5 : (h + 0.5) / 2;
      const miter = Math.hypot(run, rise) / (2 * rise);
      w = 0.5 + run + miter;
      anchor = w;
      h = 2 * rise + 1;
      inset = miter;
      body = `<path d="M0.5 0.5L${0.5 + run} ${h / 2}L0.5 ${h - 0.5}" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="miter"/>`;
      break;
    }
    case 'triangle':
      inset = w - 0.5;
      body = `<path d="M0 0L${w} ${h / 2}L0 ${h}z" fill="${color}"/>`;
      break;
    case 'stealth': {
      const notch = end.length === 'lg' ? 2 : 1;
      inset = w - notch;
      body = `<path d="M0 0L${w} ${h / 2}L0 ${h}L${notch} ${h / 2}z" fill="${color}"/>`;
      break;
    }
    case 'diamond':
      anchor = w / 2;
      body = `<path d="M0 ${h / 2}L${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}z" fill="${color}"/>`;
      break;
    case 'oval':
      anchor = w / 2;
      body = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${color}"/>`;
      break;
  }

  // Move the SVG reference point with the shortened shaft, keeping the tip at the document endpoint.
  inset = Math.min(inset, limit);
  const orient = start ? 'auto-start-reverse' : 'auto';
  const def = `<defs><marker id="${id}" viewBox="0 0 ${w} ${h}" refX="${anchor - inset}" refY="${h / 2}" markerWidth="${w}" markerHeight="${h}" orient="${orient}">${body}</marker></defs>`;
  return { id, def, inset };
}
