import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import type { QuireAiPiStreamWorker } from "@quirekit/ai-orchestrator-pi";
import { describe, expect, it, vi } from "vitest";
import { resolveQuireAiModelConnection } from "./model";

const catalog = {
  defaultProfileId: "deep",
  profiles: [{
    id: "deep", protocol: "openai-completions" as const, baseUrl: "https://example.invalid/v1", authScheme: "bearer" as const, apiKey: "sk-test",
    model: "deep-chat", providerLabel: "Deep", maxOutputTokens: 8_000, contextWindowTokens: 128_000, contextBudgetPercent: 80, thinkingLevel: "off" as const
  }]
};

/** @returns A stream Worker that records each call and answers with an empty stream. */
function recordingWorker() {
  const calls: { target: unknown; options: unknown }[] = [];
  const worker: QuireAiPiStreamWorker = {
    stream: vi.fn((target, _local, _model, _context, options) => {
      calls.push({ target, options });
      return createAssistantMessageEventStream();
    }),
    close: vi.fn()
  };
  return { worker, calls };
}

describe("model connection", () => {
  it("streams model calls through the Worker the host gives, with the key the page resolved", async () => {
    const { worker, calls } = recordingWorker();
    const connection = await resolveQuireAiModelConnection({ browserCatalog: catalog, streamWorker: worker });
    const runtime = await connection.resolveAgentRuntime!({ model: connection.primaryModel } as never);
    runtime.models.streamSimple(runtime.model, { messages: [] }, {});
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ target: { api: "openai-completions", method: "streamSimple" }, options: { apiKey: "sk-test" } });
  });

  it("streams on the page when the host turns the Worker off", async () => {
    const { worker } = recordingWorker();
    const connection = await resolveQuireAiModelConnection({ browserCatalog: catalog, streamWorker: false });
    const runtime = await connection.resolveAgentRuntime!({ model: connection.primaryModel } as never);
    const controller = new AbortController();
    controller.abort();
    runtime.models.streamSimple(runtime.model, { messages: [] }, { signal: controller.signal });
    expect(worker.stream).not.toHaveBeenCalled();
  });

  it("takes the thinking level a request chose, only for a model configured to reason", async () => {
    const reasoning = { ...catalog.profiles[0]!, id: "think", thinkingLevel: "high" as const };
    const connection = await resolveQuireAiModelConnection({ browserCatalog: { defaultProfileId: "think", profiles: [reasoning, catalog.profiles[0]!] }, streamWorker: false });
    expect(connection.primaryModel).toMatchObject({ thinkingLevel: "high", capabilities: { reasoning: true } });
    const chosen = await connection.resolveAgentRuntime!({ model: connection.primaryModel, thinkingLevel: "max" } as never);
    expect(chosen.thinkingLevel).toBe("max");
    const plain = await connection.resolveAgentRuntime!({ model: connection.availableModels![0], thinkingLevel: "max" } as never);
    expect(plain.thinkingLevel).toBe("off");
  });
});

it("suggests a usable context for models priced by request length", async () => {
  const [profile] = catalog.profiles;
  const profiles = [profile!, { ...profile!, id: "qwen", model: "qwen3.7-plus" }];
  const connection = await resolveQuireAiModelConnection({ browserCatalog: { ...catalog, profiles } });
  expect(connection.primaryModel.suggestedContextTokens).toBeUndefined();
  expect(connection.availableModels?.[0]?.suggestedContextTokens).toBe(256_000);
});
