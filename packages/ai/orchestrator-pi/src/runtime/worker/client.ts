import type { Api, AssistantMessage, AssistantMessageEvent, AssistantMessageEventStream, Model } from "@earendil-works/pi-ai";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { toCloneable } from "./clone";
import type { QuireAiPiStreamConnectOptions, QuireAiPiStreamPort, QuireAiPiStreamReply, QuireAiPiStreamWorker } from "./types";

/** How long a Worker may take to load before calls stay on the main thread, in milliseconds. */
const defaultReadyTimeout = 10_000;

/** One call the page is waiting on. */
interface PendingCall {
  /** Stream the Agent reads. */
  readonly stream: AssistantMessageEventStream;
  /** Model of the call, for error messages. */
  readonly model: Model<Api>;
  /** Sends the call to the Worker; absent once sent. */
  send?: (() => void) | undefined;
  /** Runs the call on the main thread instead, while it has not been sent. */
  readonly runLocally: () => void;
}

/**
 * @param model - Model of the call.
 * @param message - Why it failed.
 * @returns An error event in Pi's shape, so the Agent handles it as any provider error.
 */
function failure(model: Model<Api>, message: string): AssistantMessageEvent {
  const error: AssistantMessage = {
    role: "assistant", content: [], api: model.api, provider: model.provider, model: model.id,
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
    stopReason: "error", errorMessage: message, timestamp: Date.now()
  };
  return { type: "error", reason: "error", error };
}

/**
 * @param source - Stream to copy.
 * @param target - Stream the Agent reads.
 */
async function pipe(source: AssistantMessageEventStream, target: AssistantMessageEventStream): Promise<void> {
  for await (const event of source) target.push(event);
}

/**
 * Connects the page to a stream Worker. Calls made while it loads wait and are sent once it reports ready; if it fails
 * to load they run on the main thread. If it stops later, calls it was serving end with an error and later calls run
 * on the main thread.
 * @param port - The Worker, or a `MessagePort` in tests.
 * @param options - How to stop it and learn that it failed.
 * @returns The connection, shared by every runtime of the page.
 */
export function connectQuireAiPiStreamWorker(port: QuireAiPiStreamPort, options: QuireAiPiStreamConnectOptions = {}): QuireAiPiStreamWorker {
  let state: "starting" | "ready" | "broken" = "starting";
  let sequence = 0;
  const calls = new Map<number, PendingCall>();
  /** @param message - Why the Worker stopped. */
  const breakDown = (message: string) => {
    if (state === "broken") return;
    state = "broken";
    for (const [id, call] of calls) {
      calls.delete(id);
      if (call.send) call.runLocally();
      else call.stream.push(failure(call.model, message));
    }
  };
  const timer = setTimeout(() => { if (state === "starting") breakDown("The model stream worker did not start."); }, options.readyTimeoutMs ?? defaultReadyTimeout);
  options.onFailure?.(() => breakDown("The model stream worker stopped."));

  port.addEventListener("message", event => {
    const reply = event.data as QuireAiPiStreamReply;
    if (reply.type === "ready") {
      clearTimeout(timer);
      if (state !== "starting") return;
      state = "ready";
      for (const call of calls.values()) call.send?.();
      return;
    }
    const call = calls.get(reply.id);
    if (!call) return;
    if (reply.type === "failed") {
      calls.delete(reply.id);
      call.stream.push(failure(call.model, reply.message));
      return;
    }
    for (const item of reply.events) {
      // Every event of a batch shares the message as it stood after the batch.
      const full = (item.type === "done" || item.type === "error" ? item : { ...item, partial: reply.partial }) as AssistantMessageEvent;
      call.stream.push(full);
      if (item.type === "done" || item.type === "error") calls.delete(reply.id);
    }
  });
  port.start?.();

  return {
    stream(target, local, model, context, callOptions) {
      // Payload checks must run before transmission. A structured clone would drop this callback.
      if (state === "broken" || callOptions?.onPayload) return local(model, context, callOptions);
      const id = ++sequence;
      const stream = createAssistantMessageEventStream();
      const signal = callOptions?.signal;
      const call: PendingCall = {
        stream, model,
        runLocally: () => void pipe(local(model, context, callOptions), stream),
        send: () => {
          call.send = undefined;
          port.postMessage({ type: "stream", id, target, model: toCloneable(model), context: toCloneable(context), options: toCloneable(callOptions ?? {}) });
          if (signal?.aborted) port.postMessage({ type: "abort", id });
        }
      };
      calls.set(id, call);
      signal?.addEventListener("abort", () => { if (calls.has(id) && !call.send) port.postMessage({ type: "abort", id }); }, { once: true });
      if (state === "ready") call.send?.();
      return stream;
    },
    close() {
      clearTimeout(timer);
      breakDown("The model stream worker was closed.");
      options.terminate?.();
    }
  };
}
