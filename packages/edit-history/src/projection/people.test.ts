import { describe, expect, it } from "vitest";
import { versionPeople } from "./people";

/** @param id - Person. @returns A verified actor. */
const person = (id: string) => ({ id, name: `${id}名`, trust: "verified" as const });

describe("people behind a version", () => {
  it("names who saved it and who changed it once each", () => {
    expect(versionPeople({}, "zh-CN")).toBe("");
    expect(versionPeople({ actor: person("甲") }, "zh-CN")).toBe("甲名");
    expect(versionPeople({ actor: person("甲"), contributors: [person("乙"), person("甲")] }, "zh-CN")).toBe("甲名和乙名");
    expect(versionPeople({ contributors: [{ id: "robot", trust: "verified" }] }, "en")).toBe("robot");
  });

  it("counts the people after the third", () => {
    expect(versionPeople({ contributors: ["a", "b", "c", "d", "e"].map((id) => ({ id, trust: "verified" as const })) }, "en")).toBe("a, b, and c +2");
  });
});
