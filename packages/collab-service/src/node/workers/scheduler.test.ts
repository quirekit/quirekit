import { expect, it } from "vitest";
import { WorkerTaskScheduler } from "./scheduler";
import type { WorkerLimits, WorkerRequest } from "./types";

const limits: WorkerLimits = { requests: 8, pendingBytes: 1000, payloadBytes: 100, resultBytes: 1000, timeout: 1000, concurrency: 1, rooms: 10 };

/** @param id - Request id. @param roomId - Room. @param method - Method. @returns Request. */
function request(id: number, roomId: string, method: "write" | "ping"): WorkerRequest<"write" | "ping"> {
  return { format: 1, id, roomId, method, args: [] };
}

it("keeps one FIFO per room and lane, gives the secondary lane its own budget, and drains", async () => {
  const started: number[] = [], finish = new Map<number, () => void>();
  const scheduler = new WorkerTaskScheduler<"write" | "ping">(limits, task => new Promise<void>(resolve => {
    started.push(task.id); finish.set(task.id, resolve);
  }), task => task.method === "ping");
  expect(scheduler.admit(request(1, "a", "write"), 10)).toBe(true);
  expect(scheduler.admit(request(2, "a", "write"), 10)).toBe(true);
  expect(scheduler.admit(request(3, "b", "write"), 10)).toBe(true);
  expect(scheduler.admit(request(4, "a", "ping"), 10)).toBe(true);
  expect(started).toEqual([1, 4]);
  expect(scheduler.admit(request(5, "a", "write"), 101)).toBe(false);
  finish.get(1)!(); await Promise.resolve(); await Promise.resolve();
  expect(started).toEqual([1, 4, 2]);
  const drained = scheduler.drain();
  expect(scheduler.admit(request(6, "c", "write"), 10)).toBe(false);
  for (const id of [4, 2]) { finish.get(id)!(); await Promise.resolve(); await Promise.resolve(); }
  expect(started).toEqual([1, 4, 2, 3]);
  finish.get(3)!(); await drained;
});
