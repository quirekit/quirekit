import { describe, expect, it, vi } from "vitest";
import type { QuireAiModelConnection } from "../connection/types";
import { createQuireAiPageProviders } from "./providers";

const primaryModel = { id: "host-model", label: "Host model" } as QuireAiModelConnection["primaryModel"];

describe("page AI providers", () => {
  it("offers the application's models and follows later changes until the document closes", async () => {
    const mounted = new Set<() => void>(), reconnect = vi.fn(), life = new AbortController();
    const providers = createQuireAiPageProviders({
      mounted, connection: async () => ({ primaryModel, providerStatus: { state: "ready" } }) as unknown as QuireAiModelConnection
    });
    const connection = await providers.connectReading(life.signal, reconnect);
    expect(connection.primaryModel).toBe(primaryModel);
    expect(connection.read).toBeUndefined();
    expect(connection.providerSettings).toBeUndefined();
    for (const notify of mounted) notify();
    expect(reconnect).toHaveBeenCalledOnce();
    life.abort();
    expect(mounted.size).toBe(0);
  });

  it("opens the model settings when an action has no model", async () => {
    const configure = vi.fn();
    const providers = createQuireAiPageProviders({
      configure, locale: () => "en", connection: async () => ({ primaryModel }) as unknown as QuireAiModelConnection
    });
    await expect(providers.proofread({} as never)).rejects.toThrow("No model is connected");
    expect(configure).toHaveBeenCalledOnce();
  });
});
