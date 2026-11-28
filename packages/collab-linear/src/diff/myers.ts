/** One segment of an edit script over two key sequences. */
export type EditSegment =
  | { readonly kind: "equal"; readonly a: number; readonly b: number; readonly length: number }
  | { readonly kind: "delete"; readonly a: number; readonly length: number }
  | { readonly kind: "insert"; readonly b: number; readonly length: number };

/**
 * Computes a shortest edit script with Myers' O((N+M)D) algorithm. Past
 * `maxEdits` it gives up and returns delete-all plus insert-all, which is
 * still correct, only coarser.
 *
 * @param a - Keys before.
 * @param b - Keys after.
 * @param maxEdits - Edit budget.
 * @returns Segments in order.
 */
export function diffKeys(a: readonly string[], b: readonly string[], maxEdits = 4000): EditSegment[] {
  const n = a.length;
  const m = b.length;
  const offset = n + m + 1;
  const v = new Int32Array(2 * offset + 1);
  // Each saved frontier only spans the diagonals reachable at that step.
  const trace: Int32Array[] = [];
  for (let d = 0; d <= Math.min(n + m, maxEdits); d++) {
    trace.push(v.slice(offset - d - 1, offset + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!) ? v[offset + k + 1]! : v[offset + k - 1]! + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[offset + k] = x;
      if (x >= n && y >= m) return backtrack(trace, n, m);
    }
  }
  const coarse: EditSegment[] = [];
  if (n > 0) coarse.push({ kind: "delete", a: 0, length: n });
  if (m > 0) coarse.push({ kind: "insert", b: 0, length: m });
  return coarse;
}

/**
 * Rebuilds the edit script from the saved frontier of every step.
 *
 * @param trace - Frontier before each edit count, indexed from diagonal `-d - 1`.
 * @param n - Length of `a`.
 * @param m - Length of `b`.
 * @returns Segments in order.
 */
function backtrack(trace: Int32Array[], n: number, m: number): EditSegment[] {
  const reversed: EditSegment[] = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const v = trace[d]!;
    const base = d + 1;
    const k = x - y;
    const prevK = k === -d || (k !== d && v[base + k - 1]! < v[base + k + 1]!) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : v[base + prevK]!;
    const prevY = prevX - prevK;
    const startX = d === 0 ? 0 : prevK === k + 1 ? prevX : prevX + 1;
    const startY = d === 0 ? 0 : startX - k;
    if (x > startX) reversed.push({ kind: "equal", a: startX, b: startY, length: x - startX });
    if (d > 0) {
      if (prevK === k + 1) reversed.push({ kind: "insert", b: prevY, length: 1 });
      else reversed.push({ kind: "delete", a: prevX, length: 1 });
    }
    x = prevX;
    y = prevY;
  }
  return reversed.reverse();
}
