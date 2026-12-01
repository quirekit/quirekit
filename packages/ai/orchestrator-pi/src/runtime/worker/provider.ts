import type { ProviderStreams } from "@earendil-works/pi-ai";
import type { QuireAiPiStreamApi, QuireAiPiStreamWorker } from "./types";

/**
 * Routes a provider's requests through the stream Worker. It sits below authentication, so every call that reaches
 * the provider, Agent turns, conversation compaction and document transforms alike, streams in the Worker with the
 * credentials the page resolved for it; deferred-response calls stay on the page.
 * @param api - Provider API, which the Worker implements again on its side.
 * @param streams - The provider's implementation on the page, used when the Worker is unavailable.
 * @param worker - Stream Worker.
 * @returns Provider streams.
 */
export function streamsThroughWorker(api: QuireAiPiStreamApi, streams: ProviderStreams, worker: QuireAiPiStreamWorker): ProviderStreams {
  return {
    ...streams,
    stream: (model, context, options) => worker.stream({ api, method: "stream" }, streams.stream as ProviderStreams["streamSimple"], model, context, options),
    streamSimple: (model, context, options) => worker.stream({ api, method: "streamSimple" }, streams.streamSimple, model, context, options)
  };
}
