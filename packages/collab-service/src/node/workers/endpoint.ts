import { isMainThread, parentPort, workerData } from "node:worker_threads";
import { isWorkerRequest, workerBytes } from "./limits";
import { WorkerTaskScheduler } from "./scheduler";
import type { WorkerBootstrap, WorkerEndpointOptions, WorkerEvent, WorkerRequest, WorkerResponse } from "./types";

/**
 * Installs a worker room service in the caller's compiled bootstrap module.
 * @param options - Methods, lane split, room service factory and error mapping.
 * @returns No value; parent shutdown drives captured work and host resource release.
 */
export function serveWorker<M extends string, B extends WorkerBootstrap>(options: WorkerEndpointOptions<M, B>): void {
  if (isMainThread || !parentPort) throw new Error("Worker endpoint requires a native worker");
  const port = parentPort, data = workerData as B;
  if (data?.format !== 1 || !data.limits || Object.values(data.limits).some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid worker bootstrap");
  let stopped = false;
  /** @param value - Bounded terminal result or canonical event, never driver secrets. */
  const post = (value: WorkerResponse | WorkerEvent): void => {
    if (workerBytes(value) > data.limits.resultBytes) {
      // A durable event must not be silently dropped by an observer exception. Retire this
      // incarnation; exact receipts remain in storage and a reconnect reads its canonical log.
      process.exit(1);
    }
    port.postMessage(value);
  };
  const rooms = options.create(data, post);
  /** @param request - One immutable room-lane task. @returns Completion after one correlated terminal response. */
  const execute = async (request: WorkerRequest<M>): Promise<void> => {
    try { post({ format: 1, kind: "response", id: request.id, payload: await rooms.dispatch(request) }); }
    catch (error) { post({ format: 1, kind: "response", id: request.id, error: options.failure(error) }); }
  };
  const scheduler = new WorkerTaskScheduler<M>(data.limits, execute, options.secondary);
  /** @param value - Parent IPC request. */
  const receive = (value: unknown): void => {
    if (!isWorkerRequest(value, options.methods)) { process.exit(1); return; }
    if (value.method === "shutdown" && !stopped) {
      stopped = true;
      void scheduler.drain().then(() => rooms.shutdown()).then(() => post({ format: 1, kind: "response", id: value.id, payload: null }))
        .catch(() => post({ format: 1, kind: "response", id: value.id, error: "Worker shutdown failed" }));
      return;
    }
    let bytes: number;
    try { bytes = workerBytes(value); } catch { process.exit(1); return; }
    if (stopped || !scheduler.admit(value, bytes)) post({ format: 1, kind: "response", id: value.id, error: "Worker admission unavailable" });
  };
  port.on("message", receive);
}
