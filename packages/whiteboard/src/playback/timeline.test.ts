import { expect, it } from "vitest";
import { whiteboardPlayback } from "./timeline";

const ink = {
  id: "a", type: "freedraw", x: 42, y: 10, width: 60, height: 0, points: [[0, 0], [20, 0], [60, 0]],
  pressures: [0, 0.5, 1], customData: {
    quirekitTiming: { version: 1, startMs: 500, offsetsMs: [0, 100, 200] },
    quirekitContour: { xy: [0, 0, 80, 80] }, quirekitSpeed: [1, 2, 3]
  }
};
const earlier = { ...ink, id: "b", customData: { quirekitTiming: { ...ink.customData.quirekitTiming, startMs: 0 } } };
const legacy = { ...ink, id: "static", customData: {} };

it("replays retained points independently of z order and preserves the editable source", () => {
  const source = [ink, legacy, earlier];
  const before = JSON.stringify(source);
  const movie = whiteboardPlayback(source);
  expect(movie.durationMs).toBe(700);
  expect(movie.frame(50).map(i => i.id)).toEqual(["static", "b"]);
  const [partial] = movie.frame(550);
  expect(partial?.points).toEqual([[0, 0], [10, 0]]);
  expect(partial?.pressures).toEqual([0, 0.25]);
  expect(partial?.customData).toEqual({ quirekitSpeed: [1, 2] });
  expect(movie.frame(700)).toBe(source);
  expect(JSON.stringify(source)).toEqual(before);
});

it("keeps masks intact and ignores broken clocks, deleted objects and gaps longer than a second", () => {
  const masked = { ...ink, customData: { ...ink.customData, quirekitInkMask: {}, quirekitTiming: { version: 1, startMs: 30000, offsetsMs: [0, 100, 200] } } };
  const movie = whiteboardPlayback([earlier, masked]);
  expect(movie.durationMs).toBe(1400);
  expect(movie.frame(1300)).toEqual([earlier]);
  expect(movie.frame(1400)[1]).toBe(masked);
  for (const offsetsMs of [[0], [1, 2, 3], [0, 2, 1], [0, -1, 1], [0, 1, 3600001]]) {
    const bad = { ...ink, customData: { quirekitTiming: { version: 1, startMs: 0, offsetsMs } } };
    expect(whiteboardPlayback([bad, { ...ink, isDeleted: true }]).durationMs).toBe(0);
  }
});

it("makes a tap visible for at least 80ms and accepts repeated timestamps", () => {
  const tap = { ...ink, points: [[0, 0]], customData: { quirekitTiming: { version: 1, startMs: 0, offsetsMs: [0] } } };
  expect(whiteboardPlayback([tap]).durationMs).toBe(80);
  const fast = { ...ink, customData: { quirekitTiming: { version: 1, startMs: 0, offsetsMs: [0, 0, 10] } } };
  expect(whiteboardPlayback([fast]).frame(5)[0]?.points).toEqual([[0, 0], [20, 0], [40, 0]]);
});
