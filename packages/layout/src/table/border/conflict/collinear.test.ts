import { describe, expect, it } from "vitest";
import { resolveQuireTableBorderSegments } from "./resolve";
import type { QuireTableBorderCandidate } from "../../types";

const inner = { style: "single", width: 1, color: "000000", spacing: 0 };
const green = { style: "single", width: 4, color: "00aa00", spacing: 0 };

describe("candidates on one physical edge", () => {
  it("resolve to a single winner when their coordinates differ only by floating-point noise", () => {
    // Row heights summed in a different order leave the bottom of one cell a hair away from the top of the next.
    const y = 9508.933333333334;
    const segments = resolveQuireTableBorderSegments({
      snapshot: undefined as never,
      candidates: [
        candidate("cell-8:bottom", "bottom", inner, 0, { from: { x: 99, y }, to: { x: 365.7, y } }),
        candidate("cell-9:top", "top", green, 4, { from: { x: 99, y: y + 1e-9 }, to: { x: 365.70000000001, y: y + 1e-9 } })
      ]
    });

    expect(segments.map(segment => segment.border.color)).toEqual(["00aa00"]);
  });
});

/**
 * @param owner - Cell edge. @param edge - Physical edge. @param border - Border value. @param priority - Authority.
 * @param line - Edge line.
 * @returns Candidate.
 */
function candidate(
  owner: string,
  edge: QuireTableBorderCandidate["edge"],
  border: QuireTableBorderCandidate["border"],
  priority: number,
  line: QuireTableBorderCandidate["line"]
): QuireTableBorderCandidate {
  return { id: `${owner}:${priority}`, edge, border, source: priority === 4 ? "cell" : "inside", priority, ownerId: owner, edgeOwnerId: owner, line };
}
