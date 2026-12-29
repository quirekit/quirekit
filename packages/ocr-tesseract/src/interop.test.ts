import { expect, it, vi } from "vitest";
import { createTesseractOcrProvider } from "./browser";

const { createWorker, terminate } = vi.hoisted(() => {
  const terminate = vi.fn(async () => undefined);
  return { createWorker: vi.fn(async () => ({ terminate })), terminate };
});
vi.mock("tesseract.js", () => ({ default: { createWorker, OEM: { LSTM_ONLY: 1 } } }));

it("loads a lazy CommonJS worker when a browser bundler exposes only the default export", async () => {
  const provider = createTesseractOcrProvider({
    workerPath: "/worker.js", corePath: "/core", langPath: "/lang", languages: ["eng"]
  });
  expect(createWorker).not.toHaveBeenCalled();
  const session = await provider.openSession!(new AbortController().signal);
  expect(createWorker).toHaveBeenCalledWith(["eng"], 1, expect.objectContaining({ workerPath: "/worker.js" }));
  await session.close();
  expect(terminate).toHaveBeenCalledOnce();
});
