// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { createMdFileReview } from "./review";

const intent = { mode: "markdownImport", markdown: "", anchor: null } as const;
const task = { intent, ownerDocument: document, features: {}, policy: {} };

/** @param text - Reading may finish after the file is removed or replaced.
 * @returns Local file that can model a slow file system. */
function localFile(text: () => Promise<string>) {
  return Object.assign(new File([""], "review.md"), { text });
}

describe("shared Markdown file review", () => {
  it("ignores stale local reads and keeps edits scoped to the latest selection", async () => {
    const review = createMdFileReview(intent.mode);
    let finish!: (body: string) => void;
    const slow = review.load(task, localFile(() => new Promise(resolve => { finish = resolve; })));
    expect(review.read().busy).toBe(true);
    await review.load(task, localFile(async () => "\uFEFF# New\r\n\rText"));
    expect(review.read().body).toBe("# New\n\nText");
    review.edit("# New\n\nEdited");
    finish("Old");
    await slow;
    expect(review.read()).toMatchObject({ body: "# New\n\nEdited", ready: true, busy: false });
    await review.load(task);
    expect(review.read()).toMatchObject({ body: "", ready: true, busy: false });
  });

  it("clears errors on removal and never publishes a cancelled draft", async () => {
    const review = createMdFileReview(intent.mode);
    await review.load(task, localFile(async () => { throw new Error("Read failed"); }));
    expect(review.read()).toMatchObject({ body: "", ready: false, error: "fileError" });
    await review.load(task);
    expect(review.read().error).toBeUndefined();
    const changed = vi.fn();
    const unsubscribe = review.subscribe(changed);
    const pending = review.load(task, localFile(async () => "Removed before completion"));
    review.cancel();
    await pending;
    expect(changed).toHaveBeenCalledTimes(1);
    unsubscribe();
    await review.load(task);
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
