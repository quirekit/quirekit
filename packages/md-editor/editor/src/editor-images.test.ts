import { describe, expect, it } from "vitest";
import { createMdEditorExtensions } from "./editor";
import type { MdImageStorage } from "./images/types";

/** @param extensions - Product preset. @returns Options of the image feature the starter kit installs, if overridden. */
function imageOptions(extensions: ReturnType<typeof createMdEditorExtensions>): Record<string, unknown> | undefined {
  const kit = extensions.find(extension => (extension as { name?: string }).name === "starter-kit") as { options: { image?: { options?: Record<string, unknown> } } } | undefined;
  return kit?.options.image?.options;
}

describe("framework-neutral image options", () => {
  it("passes image storage and address mapping to the image feature", async () => {
    const storage: MdImageStorage = { upload: async () => "https://example.com/a.png" };
    const options = imageOptions(createMdEditorExtensions({ images: storage, imageSource: source => `/files/${source}` }));
    expect((options?.upload as MdImageStorage | undefined)?.upload).toBe(storage.upload);
    expect(await (options?.resolve as (source: string, signal: AbortSignal) => Promise<unknown>)("a.png", new AbortController().signal)).toEqual({ url: "/files/a.png" });
  });

  it("keeps the default image feature without host image options", () => {
    expect(imageOptions(createMdEditorExtensions())?.upload).toBeUndefined();
  });
});
