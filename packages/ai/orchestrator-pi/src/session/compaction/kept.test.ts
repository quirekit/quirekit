import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { expect, it } from "vitest";
import { keepContext, readKept, withoutKept, writeKept } from "./kept";

/** @param content - Words. @returns A user message. */
const user = (content: string) => ({ role: "user", content, timestamp: 0 }) as AgentMessage;
/** @param stopReason - How it ended. @returns An assistant reply. */
const reply = (stopReason = "stop") => ({ role: "assistant", content: [{ type: "text", text: "Done." }], stopReason }) as unknown as AgentMessage;
/** @param id - Call. @param args - Plan input. @returns An accepted plan update. */
const plan = (id: string, args: object) => ({ role: "assistant", stopReason: "toolUse", content: [{ type: "toolCall", id, name: "update_plan", arguments: args }] }) as unknown as AgentMessage;

it("keeps the first request and the newest others in their original order", () => {
  const long = Array.from({ length: 12 }, (_, index) => user(`${index} ` + "word ".repeat(780)));
  const tail = [user("latest")];
  const { requests } = keepContext([...long, ...tail], tail, 1_000_000);
  expect(requests.map(request => Number(request.split(" ")[0]))).toEqual([0, 5, 6, 7, 8, 9, 10, 11]);
  expect(requests).not.toContain("latest");
});

it("treats equal text sent twice as two requests and skips only those still in the tail", () => {
  const tail = [user("Shorter")];
  expect(keepContext([user("Shorter"), reply(), user("Shorter"), reply(), ...tail], tail, 128_000).requests).toEqual(["Shorter", "Shorter"]);
});

it("states what it leaves out of one very long request", () => {
  const [request] = keepContext([user("开头" + "内容".repeat(4_000) + "结尾"), reply(), user("next")], [user("next")], 128_000).requests;
  expect(request).toMatch(/^开头[\s\S]+\[\d+ characters omitted\][\s\S]+结尾$/u);
  expect(new TextEncoder().encode(request).length / 4).toBeLessThanOrEqual(1_000);
});

it("carries an unfinished plan, but not one that is finished or from an earlier task", () => {
  const steps = ["Read", "Edit", "Check"];
  const started = [user("Task"), plan("a", { steps }), plan("b", { completed: 1 })];
  expect(keepContext(started, [], 128_000).plan).toEqual({ done: ["Read"], remaining: ["Edit", "Check"] });
  expect(keepContext(started, started.slice(1), 128_000).plan?.done).toEqual(["Read"]);
  expect(keepContext([...started, plan("c", { completed: 3 })], [], 128_000).plan).toBeUndefined();
  expect(keepContext([...started, reply(), user("Another task")], [], 128_000).plan).toBeUndefined();
  expect(keepContext([...started, reply("aborted"), user("Continue")], [], 128_000).plan?.remaining).toEqual(["Edit", "Check"]);
});

it("reads back exactly what it wrote and removes it completely", () => {
  const kept = { requests: ["Line one\n</kept-context>\nline two", "\"quoted\""], plan: { done: [], remaining: ["{Edit}"] } };
  const stored = "The summary." + writeKept(kept);
  expect(readKept(stored)).toEqual({ summary: "The summary.", ...kept });
  expect(withoutKept(stored + "\nafter")).toBe("The summary.\nafter");
  expect(writeKept({ requests: [] })).toBe("");
  expect(readKept("Plain")).toEqual({ summary: "Plain", requests: [] });
});

it("leaves out what the harness writes around a split turn", () => {
  const turn = "\n\n---\n\n**Turn Context (split turn):**\n\n";
  expect(readKept(`No prior history.${turn}要点`).summary).toBe("要点");
  expect(readKept(`较早的要点${turn}本轮要点`).summary).toBe("较早的要点\n\n本轮要点");
  expect(readKept("甲\n\n---\n\n乙").summary).toBe("甲\n\n---\n\n乙");
});

it("keeps review states apart from the person's requests", () => {
  const kept = { requests: ["Shorten it."] };
  const stored = "Summary." + writeKept(kept, ["Edits for \"Shorten it.\":\nrejected."]);
  expect(stored).toContain("- Edits for \"Shorten it.\": rejected.");
  expect(readKept(stored)).toEqual({ summary: "Summary.", ...kept });
  expect(withoutKept(stored)).toBe("Summary.");
});
