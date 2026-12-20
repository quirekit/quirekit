import { expect, it } from "vitest";
import { interactionTools } from "./interaction";

it("offers reference pictures only with both a local renderer and image input", () => {
  const signal = new AbortController().signal;
  const readReference = () => "index";
  const lookReference = async () => [{ data: "picture", mimeType: "image/png" }];
  expect(interactionTools({ readReference }, signal, true).map(tool => tool.name)).toEqual(["attachment_read"]);
  expect(interactionTools({ readReference, lookReference }, signal, false).map(tool => tool.name)).toEqual(["attachment_read"]);
  const tools = interactionTools({ readReference, lookReference }, signal, true);
  expect(tools.map(tool => tool.name)).toEqual(["attachment_read", "attachment_look"]);
  expect(tools[1]!.replay).toBe("never");
});
