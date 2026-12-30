import type { ThinkingLevel } from "@earendil-works/pi-ai";
import type { QuireAiModelPort } from "@quirekit/ai-runtime";
import { classifyProviderFailure, QuireAiPiError } from "../errors";
import type { QuireAiPiModelRuntime } from "../types";

/** Reasoning effort of transform calls; `off` sends no reasoning request. */
export type QuireAiPiModelPortThinking = ThinkingLevel | "off";

/** Options of the transform model port. */
export interface QuireAiPiModelPortOptions {
  /** Reasoning effort for each call; defaults to the runtime's selection. */
  readonly thinkingLevel?: QuireAiPiModelPortThinking | undefined;
}

/**
 * Serves document transforms' plain-text completions from a Pi model runtime.
 *
 * Each call sends one system prompt and one user message without tools and
 * returns the assistant's text with token usage, including prompt-cache reads.
 *
 * @param runtime - Pi model runtime of the connection.
 * @param options - Per-port reasoning override.
 * @returns Model port for `document_transform`.
 */
export function createQuireAiPiModelPort(
  runtime: QuireAiPiModelRuntime,
  options: QuireAiPiModelPortOptions = {}
): QuireAiModelPort {
  const selected = options.thinkingLevel ?? runtime.thinkingLevel;
  // "off" is expressed by leaving reasoning out of the request.
  const reasoning = selected === undefined || selected === "off" ? undefined : selected;
  const port: QuireAiModelPort = {
    async complete({ system, prompt, images, signal, maxRequestBytes }) {
      // Pi maps the neutral messages to the final provider-specific body here, before fetch.
      let oversized = false;
      const budget = maxRequestBytes === undefined ? {} : {
        /** @param payload - Fully populated JSON including the model and request options. */
        onPayload(payload: unknown) {
          if (new TextEncoder().encode(JSON.stringify(payload)).byteLength > maxRequestBytes) {
            oversized = true;
            throw new QuireAiPiError("request-too-large", "Request exceeds the configured byte limit.");
          }
        }
      };
      if (images?.length && !runtime.model.input.includes("image")) throw new Error("This model does not accept images.");
      const content = images?.length
        ? [{ type: "text" as const, text: prompt }, ...images.map(image => ({ type: "image" as const, ...image }))]
        : prompt;
      const message = await runtime.models.completeSimple(runtime.model, {
        systemPrompt: system,
        messages: [{ role: "user" as const, content, timestamp: Date.now() }]
      }, { signal, ...budget, ...(reasoning === undefined ? {} : { reasoning }) });
      if (message.stopReason === "error" || message.stopReason === "aborted") {
        signal.throwIfAborted();
        if (oversized) throw new QuireAiPiError("request-too-large", "Request exceeds the configured byte limit.");
        throw new QuireAiPiError(classifyProviderFailure(message.errorMessage ?? ""), "The model could not complete this request.");
      }
      const text = message.content.flatMap(part => part.type === "text" ? [part.text] : []).join("");
      return { text, usage: { input: message.usage.input, output: message.usage.output, cacheRead: message.usage.cacheRead } };
    }
  };
  return Object.freeze(port);
}
