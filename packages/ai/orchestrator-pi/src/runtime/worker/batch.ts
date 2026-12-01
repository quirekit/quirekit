import type { AssistantMessage, AssistantMessageEvent } from "@earendil-works/pi-ai";
import type { QuireAiPiEventBatcher, QuireAiPiStreamEvent } from "./types";

/** Delta events, whose text accumulates and may be joined. */
const deltas = new Set(["text_delta", "thinking_delta", "toolcall_delta"]);

/**
 * Batches model events for the main thread. Consecutive deltas of one content block are joined into one; any other
 * event sends the batch at once, so starts, ends and the final message keep their order and arrive without delay.
 * Deltas otherwise wait at most one interval. Each batch carries the message as it stands after its last event,
 * once, instead of a copy with every event.
 * @param send - Receives a batch and the partial message after it.
 * @param schedule - Runs a callback after the interval; returns a canceller.
 * @returns The batcher.
 */
export function createQuireAiPiEventBatcher(
  send: (events: readonly QuireAiPiStreamEvent[], partial: AssistantMessage | null) => void,
  schedule: (callback: () => void) => () => void
): QuireAiPiEventBatcher {
  let buffer: QuireAiPiStreamEvent[] = [];
  let partial: AssistantMessage | null = null;
  let cancel: (() => void) | undefined;
  const batcher: QuireAiPiEventBatcher = {
    push(event) {
      if ("partial" in event) partial = event.partial;
      const { partial: _partial, ...bare } = event as AssistantMessageEvent & { partial?: AssistantMessage };
      const last = buffer.at(-1);
      if (deltas.has(bare.type) && last?.type === bare.type && "contentIndex" in last && "contentIndex" in bare && last.contentIndex === bare.contentIndex) {
        buffer[buffer.length - 1] = { ...last, delta: (last as { delta: string }).delta + (bare as { delta: string }).delta } as QuireAiPiStreamEvent;
      } else {
        buffer.push(bare as QuireAiPiStreamEvent);
      }
      if (!deltas.has(bare.type)) batcher.flush();
      else cancel ??= schedule(() => { cancel = undefined; batcher.flush(); });
    },
    flush() {
      cancel?.();
      cancel = undefined;
      if (buffer.length === 0) return;
      const events = buffer;
      buffer = [];
      send(events, partial);
    }
  };
  return batcher;
}
