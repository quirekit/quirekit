import { expect, it } from "vitest";
import type { QuireDocumentToolContext } from "../document-tools";
import { createPageLookTool } from "./page-look";

it("tells the model what to do instead when a page has no picture", async () => {
  const tool = createPageLookTool(async () => { throw new Error("internal reason"); });
  const failure = await Promise.resolve(tool.execute({ page: 7 }, { signal: new AbortController().signal } as QuireDocumentToolContext)).catch((error: unknown) => error);
  expect(failure).toMatchObject({ code: "page-unavailable" });
  expect((failure as Error).message).toMatch(/asking for it again will not help.*document_read and page 7/u);
  expect((failure as Error).message).not.toContain("internal reason");
});
