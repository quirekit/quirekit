import { afterEach, expect, it, vi } from "vitest";
import { continuation } from "./continuation";
import { taskPreferences, writePreferences } from "./preferences";
import { createAiChatController } from "./controller";
import { createChatFixture } from "./fixture.test-support";
import type { AiChatMessage } from "../types";

afterEach(() => vi.unstubAllGlobals());

const answer: AiChatMessage = { id: "m", role: "assistant", createdAt: "", content: "", status: "stopped", parts: [
  { id: "q", kind: "question", state: "answered", questions: [{ title: "Style?", options: ["Dark", "Light"] }], answers: [{ questionId: "0", value: "1" }] },
  { id: "extra", kind: "steer", content: "Keep the colors" },
  { id: "m:a", kind: "tasks", parallel: true, steps: [
    { label: "Intro", state: "done" }, { label: "Data", state: "failed" }, { label: "Notes", state: "failed", cancelled: true }
  ] }
] };
it("resumes the chosen scope with user decisions but never reschedules cancelled siblings", () => {
  const request = continuation(answer, "Make a deck", false, "Data");
  expect(request).toContain("Style? Light");
  expect(request).toContain("Keep the colors");
  expect(request).toContain("Reported done Intro");
  expect(request).toContain("Resume only Data");
  expect(request).not.toContain("Notes");
  expect(continuation(answer, "Make a deck", false)).not.toContain("Notes");
});

it("leaves the draft untouched when steering a plan, and releases bound helper controls", async () => {
  const steer = vi.fn(async () => true), stop = vi.fn();
  let release: (() => void) | undefined;
  const fixture = createChatFixture({ steer, async respond(turn) {
    release = turn.actions!.bindHelper!("batch", 1, stop);
    turn.actions!.progress("plan", [{ state: "pending", label: "Data" }]);
    await turn.actions!.askUser([{ title: "Style?" }], turn.signal);
    return { content: "ok" };
  } });
  const chat = createAiChatController(fixture.options);
  chat.setDraft("Start");
  const active = chat.submit();
  try {
    await vi.waitFor(() => expect(release).toBeDefined());
    const id = chat.getSnapshot().messages.at(-1)!.id;
    chat.setDraft("Future question");
    expect(await chat.directPlan!("wrong:plan", "Skip")).toBe(false);
    expect(await chat.directPlan!(id + ":plan", "Move next")).toBe(true);
    expect(chat.getSnapshot().draft).toBe("Future question");
    expect(chat.stopHelper!(id + ":batch", 1)).toBe(true);
    release!();
    expect(chat.stopHelper!(id + ":batch", 1)).toBe(false);
    expect(stop).toHaveBeenCalledTimes(1);
  } finally { chat.stop(); await active; await chat.destroy(); }
});

it("uses explicit preferences, avoids serial task overhead and backs off after failed delegation", () => {
  const pool = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => pool.get(key), setItem: (k: string, v: string) => pool.set(k, v), removeItem: (k: string) => pool.delete(k) });
  const options = { ...createChatFixture().options, parallelPlanning: true, documentKey: "slides" };
  expect(taskPreferences(options, "16 slides", []).helperLimit).toBe(0);
  expect(writePreferences("slides", { personal: "Brief", project: "Client A", parallel: true })).toBe(true);
  expect(taskPreferences(options, "16 slides", [])).toEqual({ preferences: "Brief\nClient A", helperLimit: 3 });
  expect(taskPreferences(options, "edit", []).helperLimit).toBe(0);
  expect(taskPreferences(options, "修改第 16 页", []).helperLimit).toBe(0);
  expect(taskPreferences(options, "16 页，不要并行", []).helperLimit).toBe(0);
  expect(taskPreferences(options, "16 slides", [answer]).helperLimit).toBe(0);
  expect(taskPreferences({ ...options, documentKey: "elsewhere" }, "16 slides", [])).toEqual({ preferences: "Brief", helperLimit: 0 });
});
