import { canonical } from "../../json/canonical";
import type { WorkerLimits, WorkerPoolLimitOptions, WorkerRequest } from "./types";

/** @param options - Host pool policy. @returns Valid finite worker work bounds. */
export function workerLimits(options: WorkerPoolLimitOptions): WorkerLimits {
  const limits = { requests: options.maxRequests ?? 64, pendingBytes: options.maxPendingBytes ?? 8 * 1024 * 1024,
    payloadBytes: options.maxPayloadBytes ?? 2 * 1024 * 1024, resultBytes: options.maxResultBytes ?? 32 * 1024 * 1024,
    timeout: options.timeoutMs ?? 15000, concurrency: options.concurrency ?? 4, rooms: options.maxRooms ?? 100 };
  if (Object.values(limits).some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid worker limits");
  return limits;
}

/** @param value - Detached JSON-safe IPC envelope. @returns Its canonical UTF-8 bytes. */
export function workerBytes(value: unknown): number { return new TextEncoder().encode(canonical(value)).length; }

/**
 * @param value - Internal untrusted message.
 * @param methods - The synchronization unit's room methods.
 * @returns Whether it has a supported bounded request shape.
 */
export function isWorkerRequest<M extends string>(value: unknown, methods: readonly M[]): value is WorkerRequest<M> {
  const v = value as WorkerRequest<M> | null;
  return !!v && v.format === 1 && Number.isSafeInteger(v.id) && v.id > 0 && typeof v.roomId === "string"
    && v.roomId.length <= 100 && Array.isArray(v.args) && (v.method === "close" || v.method === "shutdown" || methods.includes(v.method));
}
