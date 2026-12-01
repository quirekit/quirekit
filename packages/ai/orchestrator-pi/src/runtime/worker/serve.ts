import type { ProviderStreams } from "@earendil-works/pi-ai";
import { anthropicMessagesApi } from "@earendil-works/pi-ai/api/anthropic-messages.lazy";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import { openAIResponsesApi } from "@earendil-works/pi-ai/api/openai-responses.lazy";
import { piMessagesApi } from "@earendil-works/pi-ai/api/pi-messages.lazy";
import { createQuireAiPiEventBatcher } from "./batch";
import type { QuireAiPiStreamApi, QuireAiPiStreamCall, QuireAiPiStreamPort, QuireAiPiStreamReply, QuireAiPiStreamRequest, QuireAiPiStreamServeOptions } from "./types";

/** How long deltas wait to be joined before they are sent, in milliseconds. */
export const quireAiPiStreamBatchInterval = 40;

/** Pi's request implementations by API, created when first used. */
const implementations: Readonly<Record<QuireAiPiStreamApi, () => ProviderStreams>> = {
  "openai-completions": openAICompletionsApi,
  "openai-responses": openAIResponsesApi,
  "anthropic-messages": anthropicMessagesApi,
  "pi-messages": piMessagesApi
};

/**
 * Serves model calls over a channel: runs each call's provider request here, where parsing streamed tool arguments
 * and building events costs nothing on the page, and sends the events back in batches. Authentication was applied on
 * the page; the call carries its credentials, and nothing is kept between calls. The page keeps the Agent, tools and
 * document, and rebuilds each call's event stream from the batches.
 * @param port - The Worker's global scope, or a `MessagePort` in tests.
 * @param options - Implementations and batching interval.
 */
export function serveQuireAiPiStreams(port: QuireAiPiStreamPort, options: QuireAiPiStreamServeOptions = {}): void {
  const opened = new Map<QuireAiPiStreamApi, ProviderStreams>();
  /** @param api - Provider API. @returns Its implementation, created once. */
  const open = (api: QuireAiPiStreamApi) => {
    let streams = opened.get(api);
    if (!streams) opened.set(api, streams = options.open?.(api) ?? implementations[api]());
    return streams;
  };
  const interval = options.interval ?? quireAiPiStreamBatchInterval;
  const running = new Map<number, AbortController>();
  /** @param reply - Message to the main thread. */
  const post = (reply: QuireAiPiStreamReply) => port.postMessage(reply);

  /** @param request - Call to run. */
  async function run(request: Extract<QuireAiPiStreamRequest, { type: "stream" }>): Promise<void> {
    const controller = new AbortController();
    running.set(request.id, controller);
    const batcher = createQuireAiPiEventBatcher(
      (events, partial) => post({ type: "events", id: request.id, events, partial }),
      callback => { const timer = setTimeout(callback, interval); return () => clearTimeout(timer); }
    );
    try {
      const implementation = open(request.target.api)[request.target.method];
      const [model, context, callOptions] = [request.model, request.context, request.options] as QuireAiPiStreamCall;
      for await (const event of implementation(model, context, { ...callOptions, signal: controller.signal })) batcher.push(event);
      batcher.flush();
    } catch (error) {
      batcher.flush();
      post({ type: "failed", id: request.id, message: error instanceof Error ? error.message : String(error) });
    } finally {
      running.delete(request.id);
    }
  }

  port.addEventListener("message", event => {
    const request = event.data as QuireAiPiStreamRequest;
    if (request.type === "abort") running.get(request.id)?.abort();
    else if (request.type === "stream") void run(request);
  });
  port.start?.();
  post({ type: "ready" });
}
