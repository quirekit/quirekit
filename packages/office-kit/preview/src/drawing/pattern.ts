/** @param size - Cell pitch in slide pixels. @param ink - Foreground SVG. @returns A square tile. */
const tile = (size: number, ink: string) => ({ size, ink });

/**
 * Fill well-separated pixels first so a percentage represents area, even in small objects.
 * @param percent - DrawingML density.
 * @param color - Resolved foreground.
 * @returns An ordered screen, with the shortest exact period for half coverage.
 */
function density(percent: number, color: string) {
  if (percent === 50) return tile(2, `<path fill="${color}" d="M0 0h1v1H0Z"/><path fill="${color}" d="M1 1h1v1H1Z"/>`);
  const count = Math.round(64 * percent / 100);
  let pixels = '';
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      let rank = 0;
      for (let bit = 0; bit < 3; bit++) {
        rank = rank * 4 + (((x ^ y) >> bit) & 1) * 2 + ((y >> bit) & 1);
      }
      if (rank < count) pixels += `M${x} ${y}h1v1h-1Z`;
    }
  }
  return tile(8, `<path fill="${color}" d="${pixels}"/>`);
}

/**
 * @param pitch - Distance between successive lines on one edge.
 * @param up - Whether the line rises to the right.
 * @returns The centre stroke and both neighbouring edges clipped by the SVG pattern.
 */
function stripes(pitch: number, up: boolean) {
  // Thick strokes span adjacent tiles at the opposite corners as well as the diagonal itself.
  return [-pitch, 0, pitch].map(offset => {
    const start = up ? pitch + 1 : -1;
    const end = up ? -1 : pitch + 1;
    return `M-1 ${start + offset}L${pitch + 1} ${end + offset}`;
  }).join('');
}

/**
 * @param preset - Native pattern name.
 * @param fg - Resolved foreground.
 * @returns Geometry in SVG user space. Lines meet the next tile at matching coordinates.
 */
export function patternTile(preset: string, fg: string) {
  /** @param d - Path. @returns Filled motif. */
  const fill = (d: string) => `<path fill="${fg}" d="${d}"/>`;
  /** @param d - Path. @param width - Line weight. @returns Stroke with the background visible between lines. */
  const line = (d: string, width = 1) => `<path d="${d}" stroke="${fg}" stroke-width="${width}" fill="none"/>`;
  const pct = /^pct(\d+)$/.exec(preset);
  if (pct) return density(Number(pct[1]), fg);
  const straight = /^(lt|dk|nar|dash)?(horz|vert)$/i.exec(preset);
  if (straight) {
    const weight = straight[1];
    const pitch = weight === 'nar' ? 3 : weight === 'lt' || weight === 'dash' ? 8 : 5;
    const length = weight === 'dash' ? 5 : pitch;
    const path = straight[2]!.toLowerCase() === 'horz' ? `M0 1.5h${length}` : `M1.5 0v${length}`;
    return tile(pitch, line(path, weight === 'dk' ? 2.5 : 1));
  }
  const diagonal = /^(lt|dk|wd|dash)?(up|dn)Diag$/i.exec(preset);
  if (diagonal) {
    const weight = diagonal[1];
    const pitch = weight === 'wd' ? 12 : weight === 'lt' ? 9 : 6;
    const up = diagonal[2]!.toLowerCase() === 'up';
    const path = weight === 'dash' ? (up ? 'M1 5l4-4' : 'M1 1l4 4')
      : stripes(pitch, up);
    return tile(pitch, line(path, weight === 'dk' ? 2 : weight === 'wd' ? 4 : 1));
  }
  switch (preset) {
    case 'smCheck':
    case 'lgCheck': {
      const half = preset === 'smCheck' ? 2 : 6;
      const square = `h${half}v${half}h-${half}Z`;
      return tile(half * 2, fill(`M0 0${square}M${half} ${half}${square}`));
    }
    case 'smGrid': return tile(4, line('M0 .5H4M.5 0V4'));
    case 'lgGrid': return tile(12, line('M0 .5H12M.5 0V12'));
    case 'cross': return tile(7, line('M0 3.5H7M3.5 0V7'));
    case 'dotGrid': return tile(8, fill('M0 0h1v1H0ZM2 0h1v1H2ZM4 0h1v1H4ZM6 0h1v1H6ZM0 2h1v1H0ZM0 4h1v1H0ZM0 6h1v1H0Z'));
    case 'diagCross': return tile(8, line(stripes(8, true) + stripes(8, false)));
    case 'horzBrick': return tile(12, line('M0 .5H12M0 6.5H12M.5 0V6.5M6.5 6.5V12'));
    case 'diagBrick': return tile(8, line(stripes(8, true) + 'M0 0L4 4'));
    case 'wave': return tile(10, line('M0 2.5q2.5-3.5 5 0t5 0M0 7.5q2.5-3.5 5 0t5 0'));
    case 'zigZag': return tile(10, line('M0 4L5 1L10 4M0 9L5 6L10 9'));
    case 'weave': return tile(12, line('M0 1.5H6M0 4.5H6M6 7.5H12M6 10.5H12M7.5 0V6M10.5 0V6M1.5 6V12M4.5 6V12', 1.5));
    case 'divot': return tile(10, line('M1 1l1.5 1.5L4 1M6 8l1.5-1.5L9 8'));
    case 'shingle': return tile(12, line('M0 0Q0 6 6 6T12 0M0 12Q6 12 6 6Q6 12 12 12'));
    case 'sphere': return tile(8, `<circle cx="4" cy="4" r="3.4" fill="none" stroke="${fg}"/>` + fill('M1 4A3 3 0 0 0 7 4Q4 7 1 4Z'));
    case 'plaid': return tile(12, fill('M0 0H12V4H0ZM0 4H4V12H0ZM0 6H12V7H0ZM6 0H7V12H6Z'));
    case 'trellis': return tile(8, line(stripes(8, true) + stripes(8, false), 2.5));
    case 'smConfetti': return tile(10, fill('M1 1h1v1h-1ZM5 4h1v1h-1ZM8 2h1v1h-1ZM2 7h1v1h-1ZM7 9h1v1h-1Z'));
    case 'lgConfetti': return tile(16, fill('M1 2l3-1 1 3-3 1ZM10 2h3v3h-3ZM5 9l2-2 2 2-2 2ZM12 12l3-1 1 3-3 1ZM1 13h3v2H1Z'));
    case 'solidDmnd': return tile(8, fill('M4 0L8 4 4 8 0 4Z'));
    case 'openDmnd': return tile(10, line('M5 1L9 5 5 9 1 5Z'));
    case 'dotDmnd': return tile(8, fill('M4 0h1v1H4ZM2 2h1v1H2ZM6 2h1v1H6ZM0 4h1v1H0ZM2 6h1v1H2ZM6 6h1v1H6Z'));
    default: return density(50, fg);
  }
}
