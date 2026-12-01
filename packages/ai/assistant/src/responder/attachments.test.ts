import { createModels, fauxAssistantMessage, fauxProvider, type Context } from "@earendil-works/pi-ai";
import type { AiChatAttachment, AiChatResponderRequest } from "@quirekit/ai-chat";
import type { QuireDocumentSdk } from "@quirekit/ai-runtime";
import { describe, expect, it } from "vitest";
import { createQuireAiPiResponder } from "./pi";
import { quireAiAttachedFiles } from "./prompt";

const image: AiChatAttachment = { id: "i", name: "chart.png", mediaType: "image/png", size: 4, kind: "image", data: "iVBORw0K" };
const notes: AiChatAttachment = { id: "t", name: "notes <draft>.md", mediaType: "text/markdown", size: 9, kind: "text", data: "要点：骑行", truncated: true };

/** @returns A document with no tools. */
function emptyDocument(): QuireDocumentSdk {
  return {
    documentId: "document", tools: () => [], captureRequest: () => ({ id: "request", documentId: "document", documentRevision: "revision" }),
    releaseRequest: () => undefined, invoke: async () => ({ value: null, summary: "" }), observeInput: () => undefined, checkInput: () => undefined,
    getOperation: () => undefined, subscribe: () => () => undefined, decidePreview: () => false, reviewRequest: () => false,
    presentReply: (text: string) => text, cancel: () => false, destroy: () => undefined
  } as unknown as QuireDocumentSdk;
}

/** @param vision - Whether the model reads images. @returns Responder, the contexts its model saw and a request builder. */
function setup(vision: boolean) {
  const contexts: Context[] = [];
  const faux = fauxProvider({ provider: "attachments-test", tokensPerSecond: 1_000_000, models: [{ id: "m", input: vision ? ["text", "image"] : ["text"] }] });
  faux.setResponses([(context: Context) => { contexts.push(structuredClone(context)); return fauxAssistantMessage("看到了"); }]);
  const models = createModels();
  models.setProvider(faux.provider);
  const responder = createQuireAiPiResponder(() => ({ models, model: faux.getModel(), streamFn: models.streamSimple.bind(models) }),
    { systemPrompt: "system", maxModelTurns: 2, composePrompt: (_document, _id, prompt) => prompt });
  const document = emptyDocument();
  const request = (attachments: readonly AiChatAttachment[]): AiChatResponderRequest => ({
    id: "run", prompt: "看看附件", attachments, document, requestId: "request", signal: new AbortController().signal,
    model: { id: "m", label: "m", provider: "p", capabilities: { vision } }, authorizationMode: "full-access",
    onContentDelta: () => undefined, onReasoningDelta: () => undefined, onTrace: () => undefined
  });
  return { responder, contexts, request };
}

describe("attachments", () => {
  it("writes text files into the request and names images", () => {
    expect(quireAiAttachedFiles([])).toBe("");
    expect(quireAiAttachedFiles([image, notes])).toBe(
      "\n\n<attachments>\n<attachment name=\"chart.png\" type=\"image\" />\n<attachment name=\"notes &lt;draft&gt;.md\" truncated=\"true\">\n要点：骑行\n</attachment>\n</attachments>");
  });

  it("gives images to a model that reads them, with the text files in the request", async () => {
    const { responder, contexts, request } = setup(true);
    await responder.respond(request([image, notes]));
    const content = contexts[0]!.messages.find(message => message.role === "user")!.content;
    expect(Array.isArray(content) ? content.map(part => part.type) : []).toEqual(["text", "image"]);
    expect(JSON.stringify(content)).toContain("要点：骑行");
    expect(JSON.stringify(content)).toContain("iVBORw0K");
  });

  it("keeps images away from a model that cannot read them", async () => {
    const { responder, contexts, request } = setup(false);
    await responder.respond(request([image]));
    expect(JSON.stringify(contexts[0]!.messages)).not.toContain("iVBORw0K");
  });
});
