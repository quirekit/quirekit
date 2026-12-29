// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { createQuireAiProviderHost } from "./provider";
import { resolveQuireAiModelConnection } from "./model";

it("shares one lazy catalog across scoped tasks and refreshes retained panels together", async () => {
  let changed = () => {};
  const destroy = vi.fn(), open = vi.fn(), panel = vi.fn();
  const host = createQuireAiProviderHost({ ownerDocument: document, storage: localStorage }, options => {
    changed = options.reconnect;
    return { connection: { mode: "local" }, open, destroy };
  });
  host.mounted.add(panel);
  const initial = host.connection();
  expect(host.connection()).toBe(initial);
  expect((await initial).providerStatus.state).toBe("local");
  host.configure?.();
  expect(open).toHaveBeenCalledOnce();
  changed();
  expect(panel).toHaveBeenCalledOnce();
  expect(host.connection()).not.toBe(initial);
  host.destroy();
  expect(host.mounted.size).toBe(0);
  expect(destroy).toHaveBeenCalledOnce();
});

it("retries a transient application error without opening a local settings dialog", async () => {
  const connection = vi.fn(() => resolveQuireAiModelConnection()).mockRejectedValueOnce(new Error("offline"));
  const settings = vi.fn();
  const host = createQuireAiProviderHost({ ownerDocument: document, storage: localStorage, connection }, settings);
  expect(connection).not.toHaveBeenCalled();
  await expect(host.connection()).rejects.toThrow("offline");
  expect((await host.connection()).providerStatus.state).toBe("local");
  expect(settings).not.toHaveBeenCalled();
  host.destroy();
});
