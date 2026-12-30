import type { WhiteboardElement } from "@quirekit/whiteboard";

// Each path is one stroke. Only coordinates leave this fixture, even for digits and punctuation.
export const strokes: Record<string, [number, number][][]> = {
  "周": [
    [[12, 7], [11, 66], [9, 79], [4, 94]],
    [[12, 7], [86, 5], [89, 8], [88, 88], [85, 94], [74, 89]],
    [[25, 27], [72, 24]],
    [[48, 13], [47, 43]],
    [[20, 46], [76, 42]],
    [[30, 57], [30, 80]],
    [[30, 57], [66, 55], [65, 77]],
    [[30, 78], [65, 77]]
  ],
  "五": [
    [[14, 13], [84, 9]],
    [[48, 13], [34, 86]],
    [[21, 46], [68, 42], [72, 44], [67, 84]],
    [[6, 87], [95, 84]]
  ],
  "1": [
    [[9, 24], [18, 17], [29, 9], [27, 80]]
  ],
  "4": [
    [[30, 10], [4, 57], [48, 55]],
    [[36, 14], [35, 83]]
  ],
  ":": [
    [[9, 33], [11, 35]],
    [[9, 70], [11, 72]]
  ],
  "3": [
    [[4, 20], [13, 12], [27, 9], [37, 13], [40, 20], [36, 29], [17, 42], [28, 40], [40, 44], [44, 52], [43, 64], [34, 76], [24, 82], [9, 80], [1, 74]]
  ],
  "0": [
    [[25, 11], [13, 15], [6, 28], [3, 47], [5, 68], [10, 79], [22, 83], [34, 78], [43, 60], [46, 35], [41, 17], [33, 10], [25, 10]]
  ],
  "回": [
    [[12, 8], [11, 86]],
    [[13, 8], [87, 5], [87, 89]],
    [[29, 31], [29, 64]],
    [[29, 32], [65, 31], [64, 63]],
    [[29, 65], [65, 62]],
    [[11, 86], [87, 85]]
  ],
  "访": [
    [[16, 6], [21, 11], [26, 18]],
    [[5, 43], [25, 40], [23, 82], [39, 68]],
    [[57, 3], [62, 10], [63, 18]],
    [[33, 32], [93, 27]],
    [[60, 31], [54, 60], [49, 75], [41, 89]],
    [[58, 50], [82, 47], [80, 70], [74, 88], [69, 93], [57, 85]]
  ]
};

/** @returns Two handwritten lines without a transcription or text objects. */
export function appointment(): WhiteboardElement[] {
  const ink: WhiteboardElement[] = [];
  for (const [line, top] of [["周五 14:30", 80], ["回访", 206]] as const) {
    let left = 45;
    for (const glyph of line) {
      // Convert page coordinates to each object's own origin, keeping the slight slant.
      for (const path of strokes[glyph] ?? []) {
        const samples = path.map(([u, v]) => [left + u - v * 0.06, top + v] as const);
        const x = Math.min(...samples.map(([u]) => u));
        const y = Math.min(...samples.map(([, v]) => v));
        ink.push({
          id: "s" + (ink.length + 1), type: "freedraw", x, y,
          width: Math.max(1, ...samples.map(([u]) => u - x)),
          height: Math.max(1, ...samples.map(([, v]) => v - y)),
          points: samples.map(([u, v]) => [u - x, v - y]), strokeWidth: 5.5, strokeColor: "#1d3d72"
        });
      }
      left += glyph === " " ? 38 : glyph === ":" ? 29 : /[0-9]/.test(glyph) ? 56 : 108;
    }
  }
  return ink;
}

/** @param copies - Repeated two-line appointments. @returns Ink with distinct original identities and no transcript. */
export function appointments(copies: number) {
  const columns = copies <= 10 ? Math.min(2, copies) : 4;
  return Array.from({ length: copies }, (_, i) => appointment().map(o => ({
    ...o, id: i + "-" + o.id, x: Number(o.x) + 700 * (i % columns), y: Number(o.y) + 330 * Math.floor(i / columns)
  }))).flat();
}
