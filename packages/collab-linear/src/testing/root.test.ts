import { describe, expect, it } from "vitest";
import { transform } from "../delta/transform";
import { diffRoot, invertRoot, patchRoot } from "../tokens/root";
import type { Delta } from "../types";

type Attrs = Record<string, unknown>;

/** @param id - Thread id. @param resolved - Resolved flag. @param messages - Messages. @returns A comment-like thread record. */
const thread = (id: string, resolved = false, messages = [{ id, storyId: `s${id}`, author: "甲" }]) => ({ id, resolved, messages });

/**
 * Builds a root-only change.
 *
 * @param before - Attributes before.
 * @param after - Attributes after.
 * @returns Delta.
 */
function change(before: Attrs, after: Attrs): Delta {
  return { ops: [], root: diffRoot(before, after) };
}

/**
 * Applies two concurrent root changes, `a` first in server order, on both replicas.
 *
 * @param base - Shared attributes.
 * @param a - First user's result.
 * @param b - Second user's result.
 * @returns The first and the second user's final attributes.
 */
function merge(base: Attrs, a: Attrs, b: Attrs): [Attrs, Attrs] {
  const da = change(base, a);
  const db = change(base, b);
  const first = patchRoot(patchRoot(base, da.root), transform(da, db, true).root);
  const second = patchRoot(patchRoot(base, db.root), transform(db, da, false).root);
  return [first, second];
}

describe("document attributes", () => {
  it("round-trips nested records, keyed arrays and plain values", () => {
    const attrs: Attrs = {
      registry: { threads: [thread("0"), thread("1", true)], "a/b": { "#x": 1, "~": [1, 2] } },
      list: [{ id: 3, v: null }, { id: 4, v: undefined }],
      plain: [1, { x: 1 }],
      empty: [],
      nothing: null
    };
    expect(patchRoot({}, diffRoot({}, attrs))).toEqual(attrs);
    expect(patchRoot(attrs, diffRoot(attrs, {}))).toEqual({});
    const edited = { ...attrs, registry: { threads: [thread("1", false), thread("2")] } };
    const patch = diffRoot(attrs, edited)!;
    expect(patchRoot(attrs, patch)).toEqual(edited);
    expect(patchRoot(edited, invertRoot(attrs, patch))).toEqual(attrs);
  });

  it("keeps untouched attributes by identity", () => {
    const styles = { normal: { size: 12 } };
    const before = { styles, comments: { threads: [thread("0")] } };
    const after = patchRoot(before, diffRoot(before, { styles, comments: { threads: [] } }));
    expect(after.styles).toBe(styles);
  });

  it("merges entries added by different users", () => {
    const base = { comments: { threads: [thread("0")] } };
    const [x, y] = merge(base, { comments: { threads: [thread("0"), thread("1")] } }, { comments: { threads: [thread("0"), thread("2")] } });
    expect(x).toEqual(y);
    expect((x.comments as { threads: { id: string }[] }).threads.map((item) => item.id).sort()).toEqual(["0", "1", "2"]);
  });

  it("merges edits of different fields and entries", () => {
    const base = { comments: { threads: [thread("0"), thread("1")] }, nums: { a: { start: 1 }, b: { start: 1 } } };
    const replies = [...thread("0").messages, { id: "9", storyId: "s9", author: "乙" }];
    const [x, y] = merge(base,
      { comments: { threads: [thread("0", true), thread("1")] }, nums: { a: { start: 5 }, b: { start: 1 } } },
      { comments: { threads: [thread("0", false, replies), thread("1")] }, nums: { a: { start: 1 }, b: { start: 7 } } });
    expect(x).toEqual(y);
    expect(x).toEqual({ comments: { threads: [thread("0", true, replies), thread("1")] }, nums: { a: { start: 5 }, b: { start: 7 } } });
  });

  it("lets a delete win over a concurrent edit of the deleted entry", () => {
    const base = { comments: { threads: [thread("0"), thread("1")] } };
    const [x, y] = merge(base, { comments: { threads: [thread("1")] } }, { comments: { threads: [thread("0", true), thread("1")] } });
    expect(x).toEqual(y);
    expect(x).toEqual({ comments: { threads: [thread("1")] } });
  });
});
