import { expect, it } from "vitest";
import type { AiChatAttachment } from "@quirekit/ai-chat";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";
import { composeQuireAiPrompt, quireAiAttachedFiles, quireAiCoverageHeading, quireAiPreferenceHeading, quireAiRequestWords } from "./prompt";

/** @param context - Document view of the request. @returns The part of the SDK that composing reads. */
const document = (context?: string) => ({ describeRequest: () => context }) as unknown as QuireDocumentSdk;

it.each([undefined, "<document>\n[b1] 正文\n</document>"])("returns only what the person wrote", context => {
  const words = "把标题改短。\n\n保留第二段。";
  expect(quireAiRequestWords(composeQuireAiPrompt(document(context), "r", words))).toBe(words);
  expect(quireAiRequestWords(composeQuireAiPrompt(document(context), "r", "Shorten it."))).toBe("Shorten it.");
});

it("names attached files without their contents and drops the added instructions", () => {
  const file = { id: "f", kind: "text", name: "预算.csv", mediaType: "text/csv", size: 9, data: "机密内容" } as AiChatAttachment;
  const prompt = "对照预算" + quireAiPreferenceHeading + " subordinate" + quireAiCoverageHeading + " verify" + quireAiAttachedFiles([file]).text;
  const words = quireAiRequestWords(composeQuireAiPrompt(document("<document/>"), "r", prompt));
  expect(words).toBe("对照预算\n[Attached files: 预算.csv]");
});

it("keeps words added while an answer was being written as they are", () => {
  expect(quireAiRequestWords(" 改成三页 ")).toBe("改成三页");
});
