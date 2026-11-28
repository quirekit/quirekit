import { describe, expect, it, vi } from "vitest";
import {
  defineQuireLazyLayoutSignature,
  digestQuireLayoutSignature,
  forwardQuireLayoutSignature,
  readMaterializedQuireLayoutSignature
} from ".";

describe("block-flow layout signatures", () => {
  it("forwards lazy signatures without eagerly computing them", () => {
    const compute = vi.fn(() => "stable");
    const source = defineQuireLazyLayoutSignature({}, compute);
    const target = forwardQuireLayoutSignature({}, source);

    expect(compute).not.toHaveBeenCalled();
    expect(readMaterializedQuireLayoutSignature(target)).toBeUndefined();
    expect("layoutSignature" in target).toBe(true);
    expect((target as { readonly layoutSignature?: string }).layoutSignature).toBe("stable");
    expect(compute).toHaveBeenCalledOnce();
  });

  it("digests signatures to short keys with the same equality", () => {
    const long = "fragment".repeat(5000);
    expect(digestQuireLayoutSignature(long)).toBe(digestQuireLayoutSignature("fragment".repeat(5000)));
    expect(digestQuireLayoutSignature(long)).not.toBe(digestQuireLayoutSignature(`${long}!`));
    expect(digestQuireLayoutSignature("ab")).not.toBe(digestQuireLayoutSignature("ba"));
    expect(digestQuireLayoutSignature(long).length).toBeLessThan(32);
  });
});
