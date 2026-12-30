import type { WhiteboardElement } from "@quirekit/whiteboard";
import { strokes } from "./handwriting";

// Pen paths only. The expected words and reading order stay with the test.
const glyphs: typeof strokes = {
  ...strokes,
  一: [[[8, 53], [40, 51], [94, 49]]],
  二: [[[23, 26], [81, 24]], [[8, 80], [87, 77], [94, 79]]],
  三: [[[15, 16], [84, 13]], [[21, 49], [75, 46]], [[7, 85], [92, 82]]],
  四: [
    [[9, 15], [10, 89]], [[9, 15], [88, 12], [91, 16], [88, 88]],
    [[39, 16], [38, 39], [32, 57], [20, 69]], [[60, 15], [59, 56], [61, 61], [78, 60]],
    [[11, 84], [87, 82]]
  ],
  开: [
    [[14, 13], [86, 10]], [[5, 48], [94, 44]], [[35, 12], [34, 49], [30, 72], [15, 92]],
    [[69, 13], [69, 94]]
  ],
  会: [
    [[50, 5], [31, 27], [7, 43]], [[49, 10], [69, 28], [92, 39]],
    [[29, 42], [69, 40]], [[11, 61], [86, 58]], [[43, 60], [22, 88], [75, 82]], [[63, 70], [80, 91]]
  ],
  "2": [[[4, 24], [12, 12], [25, 9], [38, 15], [40, 27], [34, 39], [5, 80], [43, 79]]],
  "5": [
    [[11, 11], [6, 40], [22, 34], [36, 39], [42, 51], [39, 68], [26, 79], [12, 78], [5, 72]],
    [[11, 11], [40, 9]]
  ],
  "6": [[[37, 12], [23, 14], [11, 26], [5, 50], [9, 71], [22, 80], [36, 74], [43, 56],
    [36, 43], [23, 40], [10, 47], [6, 58]]],
  "7": [[[5, 13], [43, 11], [27, 43], [16, 81]]],
  "8": [[[22, 43], [7, 30], [8, 17], [20, 9], [33, 10], [41, 23], [35, 36], [10, 55],
    [5, 67], [14, 79], [30, 80], [42, 69], [38, 56], [22, 43]]],
  "9": [[[42, 29], [33, 12], [19, 9], [7, 18], [5, 35], [14, 46], [30, 45], [42, 32],
    [40, 52], [32, 71], [18, 81]]]
};

/** @param scale - World size of each handwritten character relative to the 100-unit grid.
 * @returns A two-column agenda and independent answers with the exact original object IDs. */
export function journal(scale: number) {
  const elements: WhiteboardElement[] = [];
  const slots = ["09:10", "10:45", "13:30", "16:00", "08:15", "11:20", "14:50", "17:30"];
  const lines = Array.from({ length: 20 }, (_, i) =>
    "周" + "一二三四五"[Math.floor(i / 4)] + " " + slots[i % slots.length] + (i % 3 ? " 回访" : " 开会"));
  // Include one deliberate duplicate without making either column shorter.
  lines.splice(9, 0, lines[8]!);
  lines.push("周五 18:20 开会");
  const answers = lines.map((text, row) => {
    const top = 55 + 134 * (row % 11);
    let left = 35 + 925 * Math.floor(row / 11);
    const ids: string[] = [];
    for (const glyph of text) {
      if (glyph !== " " && !glyphs[glyph]) throw new Error("Unknown glyph");
      for (const path of glyphs[glyph] ?? []) {
        const points = path.map(([u, v]) => [(left + u - 0.055 * v) * scale, (top + v) * scale] as const);
        const x = Math.min(...points.map(([u]) => u));
        const y = Math.min(...points.map(([, v]) => v));
        const id = "ink-" + elements.length;
        elements.push({
          id, type: "freedraw", x, y,
          width: Math.max(1, ...points.map(([u]) => u - x)),
          height: Math.max(1, ...points.map(([, v]) => v - y)),
          points: points.map(([u,v]) => [u - x, v - y]),
          strokeWidth: 5.4 * scale, strokeColor: "#1d3d72"
        });
        ids.push(id);
      }
      left += glyph === " " ? 33 : glyph === ":" ? 26 : /[0-9]/u.test(glyph) ? 57 : 108;
    }
    return { text, ids };
  });
  return { elements, answers };
}
