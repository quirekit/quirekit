import { expect, it, vi } from "vitest";
import type { QuireAiSessionActions } from "@quirekit/ai-runtime";
import { createPiDelegateTool } from "./tool";
import type { PiHelperSpawner } from "./types";

it("stops only the selected child, releases handles and does not request an automatic retry", async () => {
  const release = vi.fn(), progress = vi.fn();
  let cancel: (() => void) | undefined;
  const actions: QuireAiSessionActions = {
    askUser: async () => [], progress,
    bindHelper(_group, index, stop) { if (!index) cancel = stop; return release; }
  };
  const spawner: PiHelperSpawner = {
    maxHelpers: 2,
    async spawn(_, index, signal) {
      if (index) return { ok: true, text: "Done", output: 123 };
      return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
    }
  };
  const tool = createPiDelegateTool(spawner, actions);
  const run = tool.execute("p", { tasks: ["s1 to s4", "s5 to s7"] }, () => undefined, undefined as never, undefined as never, {} as never);
  cancel!();
  const result = await run;
  expect(JSON.stringify(result.content)).toContain("Do not resume");
  expect(release).toHaveBeenCalledTimes(2);
  expect(progress.mock.calls.at(-1)?.[1]).toMatchObject([{ state: "failed", cancelled: true }, { state: "done", output: 123 }]);
});

it("blocks overlapping ranges before any work starts", async () => {
  const spawn = vi.fn(async () => ({ ok: true, text: "" }));
  const tool = createPiDelegateTool({ maxHelpers: 2, spawn });
  await expect(tool.execute("p", { tasks: ["s1 to s4", "s4-s6"] }, () => undefined, undefined as never, undefined as never, {} as never))
    .rejects.toThrow("Overlapping");
  expect(spawn).not.toHaveBeenCalled();
});
