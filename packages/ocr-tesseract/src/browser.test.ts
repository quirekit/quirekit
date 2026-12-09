import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OcrImage } from "@quirekit/ocr";
import { createTesseractOcrProvider } from "./index";

const { createWorker } = vi.hoisted(() => ({ createWorker: vi.fn() }));
vi.mock("tesseract.js", () => ({ createWorker, OEM: { LSTM_ONLY: 1 } }));

const engine = createTesseractOcrProvider({ workerPath: "/worker.js", corePath: "/core", langPath: "/lang", languages: ["chi_sim", "eng"] });
const raster: OcrImage = { bytes: Uint8Array.of(1), mediaType: "image/png", width: 100, height: 60 };

describe("browser OCR provider", () => {
  beforeEach(() => { createWorker.mockReset(); });

  it("normalizes engine lines and confidence into JSON and releases the worker", async () => {
    const recognize = vi.fn(async () => ({ data: { text: "中文\nEnglish", blocks: [{ paragraphs: [{ lines: [
      { text: "中文\n", confidence: 87, bbox: { x0: -1, y0: 10, x1: 80, y1: 24 } },
      { text: "English\n", confidence: 90, bbox: { x0: 5, y0: 30, x1: 89, y1: 64 } }
    ] }] }] } }));
    const terminate = vi.fn();
    createWorker.mockResolvedValue({ recognize, terminate });
    const result = await engine.recognize(raster, new AbortController().signal);
    expect(createWorker).toHaveBeenCalledWith(["chi_sim", "eng"], 1, expect.objectContaining({ langPath: "/lang", workerBlobURL: false }));
    expect(result).toEqual({ version: 1, image: { width: 100, height: 60 }, regions: [
      { text: "中文", confidence: 0.87, bounds: { x: 0, y: 10, width: 80, height: 14 } },
      { text: "English", confidence: 0.90, bounds: { x: 5, y: 30, width: 84, height: 30 } }
    ] });
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("terminates active recognition when the caller cancels", async () => {
    const recognize = vi.fn(() => new Promise(() => {}));
    const terminate = vi.fn();
    createWorker.mockResolvedValue({ recognize, terminate });
    const controller = new AbortController();
    const result = engine.recognize(raster, controller.signal);
    await vi.waitFor(() => expect(recognize).toHaveBeenCalledOnce());
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("releases a worker that finishes initializing after cancellation", async () => {
    const recognize = vi.fn(), terminate = vi.fn();
    let ready!: (worker: { recognize: typeof recognize; terminate: typeof terminate }) => void;
    createWorker.mockImplementation(() => new Promise(resolve => { ready = resolve; }));
    const controller = new AbortController();
    const result = engine.recognize(raster, controller.signal);
    await vi.waitFor(() => expect(createWorker).toHaveBeenCalledOnce());
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    ready({ recognize, terminate });
    await vi.waitFor(() => expect(terminate).toHaveBeenCalledOnce());
    expect(recognize).not.toHaveBeenCalled();
  });

  it("reuses exactly one worker until a multipage session closes", async () => {
    const recognize = vi.fn(async () => ({ data: { text: "page", blocks: [] } }));
    const terminate = vi.fn();
    createWorker.mockResolvedValue({ recognize, terminate });
    const signal = new AbortController().signal;
    const session = await engine.openSession!(signal);
    await session.recognize(raster, signal);
    await session.recognize(raster, signal);
    expect(createWorker).toHaveBeenCalledOnce();
    expect(recognize).toHaveBeenCalledTimes(2);
    expect(terminate).not.toHaveBeenCalled();
    await session.close();
    await session.close();
    expect(terminate).toHaveBeenCalledOnce();
    await expect(session.recognize(raster, signal)).rejects.toMatchObject({ name: "AbortError" });
  });

  it("aborts a reused engine during an image and releases it once", async () => {
    const recognize = vi.fn(() => new Promise(() => {})), terminate = vi.fn();
    createWorker.mockResolvedValue({ recognize, terminate });
    const abort = new AbortController();
    const session = await engine.openSession!(abort.signal);
    const result = session.recognize(raster, abort.signal);
    await vi.waitFor(() => expect(recognize).toHaveBeenCalledOnce());
    abort.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    await session.close();
    expect(terminate).toHaveBeenCalledOnce();
  });
});
