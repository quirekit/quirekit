import { expect, it } from "vitest";
import type { AiChatSnapshot } from "../../types";
import { chatFileRange, moveChatFile, openChatFile } from "./preview";

it("keeps citations and surrogate pairs intact in both preview directions", () => {
  const data = "x".repeat(7999) + "🌊" + "y".repeat(30);
  const file = { id:"note", name:"Notes", kind:"text", data, size:data.length, mediaType:"text/plain", truncated:false } as const;
  const snapshot = { messages:[], draftAttachments:[file] } as unknown as AiChatSnapshot;
  const first = openChatFile(snapshot, "note")!;
  expect(chatFileRange(first,"en").text).toBe(data.slice(0,8001));
  const second = moveChatFile(first,1);
  expect(chatFileRange(second,"en").text).toBe("y".repeat(30));
  expect(moveChatFile(second,-1)).toEqual(first);
  expect(chatFileRange(openChatFile(snapshot,"note",1,9)!,"en").text).toBe("y".repeat(30));
  expect(openChatFile(snapshot,"unrelated")).toBeUndefined();
});
