import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createItem } from "../model/objects";
import type { Item } from "../model/types";
import type { Board } from "../session";
import { fileText } from "./paint";
import type { WhiteboardFileReference, WhiteboardFileResolution, WhiteboardFileSource } from "./types";
import { FileViews } from "./views";

/** @param fileId - Original. @param x - Left edge. @param range - Optional fragment. @returns A file card. */
function card(fileId: string, x: number, range?: string): Item {
  return {
    ...createItem("rectangle", { x: 0, y: 0 }), x, y: 10, width: 272, height: 120,
    customData: { quirekitKind: "file", reference: { namespace: "studio", fileId, ...(range ? { range } : {}) } }
  };
}

/** @param elements - Current page. @param source - Host service. @returns A mounted view cache with a movable camera. */
function setup(elements: Item[], source: WhiteboardFileSource) {
  const board = {
    options: { fileSource: source },
    win: { setTimeout, clearTimeout, createImageBitmap: vi.fn() },
    root: { clientWidth: 1000, clientHeight: 600 },
    camera: { x: 0, y: 0, k: 1 },
    lifetime: new AbortController(),
    dragging: false,
    scene: { elements },
    book: { state: { pages: [{ scene: { elements } }] } },
    draw: vi.fn(),
    refresh: vi.fn()
  };
  return { board, views: new FileViews(board as unknown as Board) };
}

/** @param title - Displayed name. @param revision - Current version. @returns A ready host answer. */
function ready(title: string, revision = "r1"): WhiteboardFileResolution {
  return { status: "ready", title, revision };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("reads nothing before a user action unless the host allows it", async () => {
  const resolve = vi.fn(async () => ready("A"));
  const { views } = setup([card("a", 0)], { namespace: "studio", resolve });
  views.settle();
  await vi.runAllTimersAsync();
  expect(resolve).not.toHaveBeenCalled();
});

it("reads each visible file once, at most four at a time, and cancels cards that leave the view", async () => {
  const waiting = new Map<string, { done: (value: WhiteboardFileResolution) => void; signal: AbortSignal }>();
  const resolve = vi.fn((ref: WhiteboardFileReference, signal: AbortSignal) =>
    new Promise<WhiteboardFileResolution>(done => waiting.set(ref.fileId, { done, signal })));
  const items = [...["a", "b", "c", "d", "e", "a"].map((id, i) => card(id, i * 20)), card("far", 5000)];
  const { board, views } = setup(items, { namespace: "studio", resolveVisible: true, resolve });
  views.settle();
  views.settle();
  await vi.runAllTimersAsync();
  expect([...waiting.keys()]).toEqual(["a", "b", "c", "d"]);
  waiting.get("a")!.done(ready("A"));
  await vi.runAllTimersAsync();
  expect([...waiting.keys()]).toEqual(["a", "b", "c", "d", "e"]);
  expect(views.of(items[0]!)).toBe(views.of(items[5]!));
  board.camera.x = -4800;
  views.settle();
  await vi.runAllTimersAsync();
  expect(waiting.get("b")!.signal.aborted).toBe(true);
  expect(resolve).toHaveBeenLastCalledWith(expect.objectContaining({ fileId: "far" }), expect.any(AbortSignal));
  waiting.get("b")!.done(ready("late"));
  await vi.runAllTimersAsync();
  expect(views.of(items[1]!)).toBeUndefined();
});

it("keeps old content while rereading and after a connection failure, but drops it when access ends", async () => {
  let answer: () => Promise<WhiteboardFileResolution> = async () => ready("First");
  const item = card("a", 0), other = card("a", 40, "B2");
  const { views } = setup([item, other], { namespace: "studio", resolveVisible: true, resolve: () => answer() });
  const title = () => {
    const view = views.of(item)?.resolution;
    return view?.status === "ready" ? view.title : view?.status;
  };
  views.settle();
  await vi.runAllTimersAsync();
  answer = async () => { throw new Error("offline"); };
  views.refresh(["a"]);
  expect(title()).toBe("First");
  await vi.runAllTimersAsync();
  expect(title()).toBe("First");
  answer = async () => ready("Second", "r2");
  views.refresh();
  await vi.runAllTimersAsync();
  expect(title()).toBe("Second");
  answer = async () => ({ status: "denied" });
  views.refresh(["a"]);
  await vi.runAllTimersAsync();
  expect(title()).toBe("denied");
  expect(views.of(other)?.resolution.status).toBe("denied");
});

it("stops after a failed first reading and releases a thumbnail with its last card", async () => {
  const resolve = vi.fn(async (ref: WhiteboardFileReference): Promise<WhiteboardFileResolution> => {
    if (ref.fileId === "bad") throw new Error("offline");
    return { status: "ready", title: "A", revision: "r1", thumbnail: new Blob(["x"], { type: "image/png" }), badge: { label: "2 处更新", tone: "warning" } };
  });
  const item = card("a", 0), bad = card("bad", 40);
  const { board, views } = setup([item, bad], { namespace: "studio", resolveVisible: true, resolve });
  const image = { width: 200, height: 280, close: vi.fn() };
  board.win.createImageBitmap.mockResolvedValue(image);
  for (let i = 0; i < 3; i++) {
    views.settle();
    await vi.runAllTimersAsync();
  }
  expect(resolve).toHaveBeenCalledTimes(2);
  expect(views.of(item)).toMatchObject({ image, resolution: { badge: { label: "2 处更新", tone: "warning" } } });
  views.leave();
  expect(views.of(item)?.image).toBe(image);
  board.book.state.pages = [{ scene: { elements: [bad] } }];
  views.prune();
  expect(image.close).toHaveBeenCalledOnce();
  expect(views.of(item)).toBeUndefined();
});

it("shortens long names without splitting a character", () => {
  const ctx = { measureText: (text: string) => ({ width: [...text].length * 10 }) } as unknown as CanvasRenderingContext2D;
  expect(fileText(ctx, "投标文件", 100, 2)).toEqual(["投标文件"]);
  expect(fileText(ctx, "一二三四五六七八九十甲乙", 50, 2)).toEqual(["一二三四五", "六七八九…"]);
  expect(fileText(ctx, "😀😀😀😀", 30, 1)).toEqual(["😀😀…"]);
  expect(fileText(ctx, "  ", 30, 2)).toEqual([]);
});
