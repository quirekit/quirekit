import type { Model } from "@earendil-works/pi-ai";
import type { QuireAiPiDirectRuntimeOptions } from "./types";

// Alibaba Cloud's own endpoints. Other hosts of Qwen models may reject these fields.
const hosts = /(?:^|\.)(?:aliyuncs\.com|qianwenaiapi\.com)$/iu;
// Qwen models that document explicit caching; `qwen-max` only has the automatic kind, which a marker would turn off.
const cached = /^qwen(?:3\.[5-9]|[4-9]|-plus|-flash|3-coder-flash|3-vl-plus)/iu;
// Those of them that never think, or always do, and so have no switch.
const unswitchable = /^qwen3(?:-coder|\.7-max-(?:preview|2026-05-17)|\.8-2\.4t)/iu;
// Models that drop earlier reasoning from the history at every new user message unless told to keep it.
const forgetful = /^qwen3\.(?:[67]|8-max)/iu;

/**
 * Says what Qwen models on Alibaba Cloud need to be told. Their automatic cache is best effort and drops long
 * conversations midway, so the prefix is marked; and most of them think unless a request turns it off.
 * @param options - Runtime options.
 * @returns Model settings; empty for other providers.
 */
export function qwenRequests(options: Pick<QuireAiPiDirectRuntimeOptions, "api" | "baseUrl" | "modelId">): Partial<Pick<
  Model<"openai-completions">, "compat" | "reasoning" | "samplingParams"
>> {
  if (options.api !== "openai-completions" || !URL.canParse(options.baseUrl)) return {};
  if (!hosts.test(new URL(options.baseUrl).hostname) || !cached.test(options.modelId)) return {};
  return {
    // A model that can reason is told with every call whether to, by the level of that call.
    ...(unswitchable.test(options.modelId) ? {} : { reasoning: true }),
    compat: {
      cacheControlFormat: "anthropic",
      ...(unswitchable.test(options.modelId) ? {} : { thinkingFormat: "qwen" })
    },
    ...(forgetful.test(options.modelId) ? { samplingParams: { preserve_thinking: true } } : {})
  };
}
