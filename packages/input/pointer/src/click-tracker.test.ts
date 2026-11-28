import { describe, expect, it } from "vitest";
import { createQuirePointerClickTracker } from "./click-tracker";

describe("shared pointer click series", () => {
  it("shares Classic timing and distance rules without a browser detail count", () => {
    const tracker = createQuirePointerClickTracker();
    expect(tracker.resolveClickCount({ clientX: 0, clientY: 0, timeStamp: 0 })).toBe(1);
    expect(tracker.resolveClickCount({ clientX: 2, clientY: 0, timeStamp: 150 })).toBe(2);
    expect(tracker.resolveClickCount({ clientX: 3, clientY: 1, timeStamp: 300 })).toBe(3);
    expect(tracker.resolveClickCount({ clientX: 20, clientY: 1, timeStamp: 350 })).toBe(1);
    expect(tracker.resolveClickCount({ clientX: 20, clientY: 1, timeStamp: 1000 })).toBe(1);
  });
  it("honors native counts and explicit ownership reset", () => {
    const tracker = createQuirePointerClickTracker();
    expect(tracker.resolveClickCount({ clientX: 0, clientY: 0, timeStamp: 100, detail: 3 })).toBe(3);
    tracker.reset(); expect(tracker.snapshot()).toBeNull();
    expect(tracker.resolveClickCount({ clientX: 0, clientY: 0, timeStamp: 101 })).toBe(1);
  });
});
