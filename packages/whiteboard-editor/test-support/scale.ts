import { boxOf, hit, pick, intersects } from "../src/board/model/geometry";
import { candidates } from "../src/board/model/spatial";
import { createItem } from "../src/board/model/objects";
import { paint } from "../src/board/render/paint";

/** @returns Interaction counts and exact last-frame parity for a fixed camera trace. */
export function measure() {
  const items = Array.from({ length: 5000 }, (_, i) => ({
    ...createItem("rectangle", { x: (i % 100) * 230, y: Math.floor(i / 100) * 200 }),
    angle: (i % 5) * 0.1
  }));
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 600;
  const ctx = canvas.getContext("2d")!;
  const trace = Array.from({ length: 90 }, (_, i) => ({ x: i * 24, y: i * 12, width: 960, height: 600 }));
  const results: { ms: number; ids: (string | undefined)[]; pixels: string }[] = [];
  let max = 0;
  for (const indexed of [false, true]) {
    const now = performance.now(),
      ids = [];
    for (const view of trace) {
      ctx.setTransform(1, 0, 0, 1, -view.x, -view.y);
      ctx.clearRect(view.x, view.y, 960, 600);
      if (indexed) {
        paint(ctx, items, {}, view);
        ids.push(pick(items, view, 6)?.id);
        max = Math.max(max, candidates(items, view, boxOf).length);
      } else {
        const visible = items.filter((item) => intersects(boxOf(item), view));
        paint(ctx, visible, {});
        ids.push([...items].reverse().find((item) => hit(item, view, 6))?.id);
      }
    }
    results.push({ ms: Math.round(performance.now() - now), ids, pixels: canvas.toDataURL() });
  }
  return {
    linear: results[0]!.ms,
    indexed: results[1]!.ms,
    max,
    identical: JSON.stringify(results[0]!.ids) === JSON.stringify(results[1]!.ids) && results[0]!.pixels === results[1]!.pixels
  };
}
