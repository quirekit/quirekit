import { describe, expect, it } from "vitest";
import { expandSlashCommands } from "./slash";

describe("expandSlashCommands", () => {
  const commands = [{ id: "cover", label: "封面页", prompt: "[Use the skill cover]" }];

  it("replaces picked commands with their prompts and keeps the typed text", () => {
    const draft = "/封面页 做一页封面";
    expect(expandSlashCommands(draft, [{ id: "t1", key: "cover", kind: "command", from: 0, to: 4, text: "/封面页" }], commands))
      .toBe("[Use the skill cover] 做一页封面");
  });

  it("leaves a draft without picked commands alone, including a token whose text was edited away", () => {
    expect(expandSlashCommands("做一页封面", [], commands)).toBeUndefined();
    expect(expandSlashCommands("/封面 做", [{ id: "t1", key: "cover", kind: "command", from: 0, to: 4, text: "/封面页" }], commands)).toBeUndefined();
  });
});
