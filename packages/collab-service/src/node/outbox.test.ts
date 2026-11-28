import { expect, it } from "vitest";
import { SocketOutbox } from "./outbox";
import type { OutboxSocket } from "./types";

/** @returns Socket stand-in that completes sends on demand. */
function socket() {
  const pending: Array<() => void> = [];
  const state = { readyState: 1, bufferedAmount: 0, closed: [] as Array<[number, string]>, sent: [] as string[] };
  const transport: OutboxSocket = {
    get readyState() { return state.readyState; },
    get bufferedAmount() { return state.bufferedAmount; },
    send(data, done) { state.sent.push(data); pending.push(() => done()); },
    close(code, reason) { state.closed.push([code, reason]); state.readyState = 3; }
  };
  return { transport, state, flush: () => pending.splice(0).forEach(run => run()) };
}

it("keeps order, counts sent bytes and closes when the byte budget is exceeded", async () => {
  const { transport, state, flush } = socket();
  const metrics = { limitedConnections: 0, sentMessages: 0, sentBytes: 0 };
  const outbox = new SocketOutbox<{ n: number }>(transport, 20, metrics);
  const first = outbox.send({ n: 1 });
  await Promise.resolve(); await Promise.resolve();
  flush(); await first;
  expect(state.sent).toEqual(['{"n":1}']); expect(metrics).toMatchObject({ sentMessages: 1, sentBytes: 7 });
  state.bufferedAmount = 15;
  await expect(outbox.send({ n: 2 })).rejects.toThrow(/budget/u);
  expect(state.closed).toEqual([[1013, "Output budget exceeded"]]); expect(metrics.limitedConnections).toBe(1);
});

it("closes instead of sending when read access was withdrawn", async () => {
  const { transport, state } = socket();
  const outbox = new SocketOutbox<string>(transport, 100, { limitedConnections: 0, sentMessages: 0, sentBytes: 0 });
  await expect(outbox.send("secret", async () => false)).rejects.toThrow(/withdrawn/u);
  expect(state.sent).toEqual([]); expect(state.closed[0]).toEqual([1008, "Read access withdrawn"]);
});
