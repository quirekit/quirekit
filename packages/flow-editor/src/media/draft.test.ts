import { describe, expect, it, vi } from "vitest";
import { createFlowchartIcon, createFlowchartImageNode } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import { createFlowMediaDraft } from "./draft";
import { applyFlowMedia, captureFlowMedia } from "./request";

/** @returns A replaceable grouped image with intentionally independent selection state. */
function fixture() {
  const node = { ...createFlowchartImageNode("photo", createFlowchartIcon("server"), { x: 8, y: 20 }), parentId: "collection" };
  const state = { selectedIds: [node.id], selectionLocked: false, composing: false, readOnly: false };
  const setImage = vi.fn();
  const owner = { getState: () => state, getDocument: async () => ({ nodes: [node] }), setImage } as unknown as FlowchartEditor;
  return { owner, state, node, setImage };
}

describe("flow media task", () => {
  it("commits the last measured region only once the image is ready and composition ends", async () => {
    const model = createFlowMediaDraft(await captureFlowMedia(fixture().owner, 1, "icons", false), true);
    expect(model.project(model.read()).disabled).toBe(true);
    model.choose("cloud", "Cloud");
    model.edit({ fit: "cover", alt: "Network" });
    model.crop();
    const area = { left: 0.25, right: 0, top: 0, bottom: 0 };
    const apply = vi.fn();
    expect(model.finish(area, apply)).toBe(false);
    model.ready();
    model.edit({ composing: true });
    expect(model.finish(area, apply)).toBe(false);
    model.edit({ composing: false });
    expect(model.finish({ ...area, right: 1 }, apply)).toBe(false);
    expect(model.read().error).toBeTruthy();
    expect(model.finish(area, apply)).toBe(true);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls[0]![0]).toMatchObject({ alt: "Network", crop: area, fit: "cover" });
  });

  it("retains the source parent and rejects late commits to a different selection, owner or document", async () => {
    const { owner, node, state, setImage } = fixture();
    const task = await captureFlowMedia(owner, 1, "upload", true);
    const image = createFlowchartIcon("user");
    expect(task.node).toBe(node);
    expect(() => applyFlowMedia(task, fixture().owner, 1, image)).toThrow();
    expect(() => applyFlowMedia(task, owner, 2, image)).toThrow();
    state.selectedIds = ["other"];
    expect(() => applyFlowMedia(task, owner, 1, image)).toThrow();
    state.selectedIds = [node.id];
    state.selectionLocked = true;
    await expect(captureFlowMedia(owner, 1, "upload", true)).rejects.toThrow();
    expect(() => applyFlowMedia(task, owner, 1, image)).toThrow();
    expect(setImage).not.toHaveBeenCalled();
    state.selectionLocked = false;
    applyFlowMedia(task, owner, 1, image);
    expect(setImage).toHaveBeenCalledWith(node.id, image, node);
  });

  it("restores the original source on file removal and ignores decoding after close", async () => {
    const { owner, node } = fixture();
    const model = createFlowMediaDraft(await captureFlowMedia(owner, 1, "upload", true), false);
    const notify = vi.fn();
    const stop = model.subscribe(notify);
    const file = { name: "test.svg", type: "image/svg+xml", size: 10, text: async () => "<svg/>" } as File;
    const document = {} as Document;
    const first = model.upload(file, document);
    await model.upload(undefined, document);
    await first;
    expect(model.read()).toMatchObject({ image: node.image, busy: false, error: "" });
    const final = model.upload(file, document);
    stop();
    const before = model.read();
    await final;
    expect(model.read()).toBe(before);
  });
});
