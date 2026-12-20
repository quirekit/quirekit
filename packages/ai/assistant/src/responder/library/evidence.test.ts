import { expect, it } from "vitest";
import type { AiChatEvidence } from "@quirekit/ai-chat";
import { referenceLibrary } from "./create";

it("separates bilingual hits from line coverage and only advances after verified reads", async () => {
  const events: AiChatEvidence[] = [];
  const lib = referenceLibrary([{ kind: "document", size: 10, mediaType: "application/test", id: "f", data: "", name: "memo",
    parts: [{ name: "a", text: "Report\nRevenue 15" }, { name: "b", text: "Overview" }] }], false, undefined, source => events.push(source));
  await lib.search({ query: "营收" }, new AbortController().signal);
  expect(events[0]).toMatchObject({ kind: "match", part: 1, from: 2, complete: 0, missing: [1, 2] });
  lib.read({ file: 1, part: 1, from: 2 });
  expect(events.at(-1)).toMatchObject({ from: 2, to: 2, complete: 0 });
  lib.read({ file: 1, part: 1, limit: 1 });
  expect(events.at(-1)).toMatchObject({ complete: 1, missing: [2] });
  lib.read({ file: 1, parts: [2] });
  expect(events.at(-1)).toMatchObject({ complete: 2, missing: [] });
});
