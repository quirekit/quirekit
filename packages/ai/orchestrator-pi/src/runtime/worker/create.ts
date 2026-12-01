import { connectQuireAiPiStreamWorker } from "./client";
import type { QuireAiPiStreamWorker } from "./types";

/**
 * Starts the page's model stream Worker. The Worker script is the package's `stream-worker.mjs`, built beside this
 * module, so bundlers that understand `new Worker(new URL(...))` package it with its dependencies.
 * @returns The connection, or undefined where Workers are not available, such as servers and tests.
 */
export function createQuireAiPiStreamWorker(): QuireAiPiStreamWorker | undefined {
  if (typeof Worker === "undefined") return undefined;
  let worker: Worker;
  try {
    worker = new Worker(new URL("./stream-worker.mjs", import.meta.url), { type: "module", name: "quirekit-ai-model-stream" });
  } catch {
    return undefined;
  }
  return connectQuireAiPiStreamWorker(worker, {
    terminate: () => worker.terminate(),
    onFailure: listener => worker.addEventListener("error", listener)
  });
}
