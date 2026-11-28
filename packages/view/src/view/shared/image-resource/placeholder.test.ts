import { describe, expect, it } from "vitest";
import type { QuireDisplayCommand, QuireImageCommand } from "@quirekit/renderer";
import { readQuireUnavailableImageCopy } from "./copy";
import { createQuireMountedImagePlaceholder, createQuireUnavailableImagePlaceholder } from "./placeholder";

const image: QuireImageCommand = { id: "picture", kind: "image", rect: { x: 0, y: 0, width: 320, height: 200 }, resourceKey: "asset" };

/** @param command - Placeholder command. @returns Caption painted inside it, if any. */
function caption(command: QuireDisplayCommand): string | undefined {
  if (command.kind !== "clip") return undefined;
  const text = command.commands.find(child => child.kind === "text");
  return text?.kind === "text" ? text.text : undefined;
}

describe("unavailable image placeholders", () => {
  it("captions each known reason in the interface language", () => {
    const chinese = readQuireUnavailableImageCopy("zh-CN"), english = readQuireUnavailableImageCopy("en-US");
    expect(caption(createQuireUnavailableImagePlaceholder(image, "missing", chinese))).toBe("图片资源缺失");
    expect(caption(createQuireUnavailableImagePlaceholder(image, "unsupported", chinese))).toBe("图片格式不受支持");
    expect(caption(createQuireUnavailableImagePlaceholder(image, "unreadable", english))).toBe("Image could not be read");
    expect(caption(createQuireUnavailableImagePlaceholder(image, "missing"))).toBeUndefined();
  });

  it("treats unresolved resources as missing and failed decodes as unreadable", () => {
    const copy = readQuireUnavailableImageCopy("zh-CN");
    expect(caption(createQuireMountedImagePlaceholder(image, "unresolved", copy))).toBe("图片资源缺失");
    expect(caption(createQuireMountedImagePlaceholder(image, "failed", copy))).toBe("图片无法读取");
    expect(createQuireMountedImagePlaceholder(image, "loading", copy)).toMatchObject({ kind: "fill-rect", fillStyle: "#eef2ff" });
  });

  it("keeps a flat neutral shape for rotated images", () => {
    const rotated = { ...image, transform: { rotation: 30, flipHorizontal: false, flipVertical: false } };
    expect(createQuireUnavailableImagePlaceholder(rotated, "missing", readQuireUnavailableImageCopy("en"))).toMatchObject({ kind: "path", fillStyle: "#f4f5f7" });
  });
});
