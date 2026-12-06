import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../document-sdk/error";
import { createDocumentSdkShell, type QuireDocumentSdkEngineRequests } from "../document-sdk/shell";
import type { DocumentRequestState } from "../document-sdk/requests/types";
import type { QuireDocumentSdk } from "../document-sdk/types";
import type { QuireDocumentTool } from "../document-tools";
import { createQuireAiSkillTool } from "../skills/tool";
import type { QuireAiSkillLibrary } from "../skills/types";
import type { QuireAiToolWriteAuthorizationRequest } from "../tool-host";
import { createQuireAiSlidesPreviews, createQuireAiSlidesRecorder, createQuireAiSlidesWriter } from "./review";
import { composeQuireAiSlidesInstructions } from "./instructions";
import { createQuireAiSlidesLookTool } from "./look";
import { createQuireAiSlidesEditTool, createQuireAiSlidesHelpTool, createQuireAiSlidesReadTool } from "./tools";
import type { QuireAiSlidesDocument, QuireAiSlidesWriteDecision } from "./types";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView, type QuireAiSlidesIdentity } from "./view/view";

/** Slides listed in request context; longer decks are read with document_read. */
const contextSlideLimit = 30;

/** Options of a slides document SDK. */
export interface QuireAiSlidesDocumentSdkOptions {
  /** Stable application document identity; a new document needs a new SDK. */
  readonly documentId: string;
  /** Optional read policy applied before document data is exposed. */
  readonly authorizeRead?: ((toolName: string) => boolean) | undefined;
  /** Write policy, consulted at every write; default allowed without review. */
  readonly authorizeWrite?: ((request: QuireAiToolWriteAuthorizationRequest) => QuireAiSlidesWriteDecision) | undefined;
  /** Skills offered through `skill_read`, such as design methods; without an enabled skill the tool is not served. */
  readonly skills?: QuireAiSkillLibrary | undefined;
}

/** Document SDK of a presentation. */
export interface QuireAiSlidesDocumentSdk extends QuireDocumentSdk {
  /** @param requestId - Captured request. @returns Model-facing context of the request. */
  describeRequest(requestId: string): string | undefined;
  /** @returns System instructions of the presentation assistant. */
  instructions(): string;
}

/**
 * Creates the document SDK of a presentation: the core read, edit and help tools on the port,
 * request context, review and reply presentation. The model-visible surface is designed here;
 * the editor only provides the port and describes its commands.
 * @param document - Slide document port.
 * @param options - Identity and application policy.
 * @returns Document SDK.
 */
export function createQuireAiSlidesDocumentSdk(document: QuireAiSlidesDocument, options: QuireAiSlidesDocumentSdkOptions): QuireAiSlidesDocumentSdk {
  const identity = createQuireAiSlidesIdentity();
  const recorder = createQuireAiSlidesRecorder();
  const checkpoints = new Map<string, unknown>();
  const contexts = new Map<string, string>();
  /** @returns The whole deck view now. */
  const view = () => renderQuireAiSlidesView(document.read(), identity, { limit: 1000 }).text;
  const sdk = createDocumentSdkShell({
    documentId: options.documentId,
    authorizeRead: options.authorizeRead,
    presentReply: (text, language) => presentSlidesReply(text, document, identity, language)
  }, ({ emit, receipt }) => {
    const writer = createQuireAiSlidesWriter({ document, recorder, checkpoints, authorizeWrite: options.authorizeWrite, receipt });
    const tools = (): readonly QuireDocumentTool[] => [
      createQuireAiSlidesReadTool(document, identity),
      createQuireAiSlidesEditTool(document, identity, writer),
      createQuireAiSlidesHelpTool(document),
      // Pictures need an editor that draws slides; models without image input never get the tool.
      ...(document.picture === undefined ? [] : [createQuireAiSlidesLookTool(document as Parameters<typeof createQuireAiSlidesLookTool>[0], identity)]),
      // Without an enabled skill the tool would only cost tokens.
      ...(options.skills === undefined || options.skills.enabledEntries().length === 0 ? [] : [createQuireAiSkillTool(options.skills)])
    ];
    return {
      isOpen: () => document.isOpen(),
      isEditable: () => document.isEditable(),
      writeKey: document,
      requests: createSlidesRequests(document, options.documentId, tools),
      previews: createQuireAiSlidesPreviews(document, options.documentId, recorder, checkpoints, view, emit),
      onDestroy: listener => document.onDestroy(listener),
      destroy() {
        contexts.clear();
        checkpoints.clear();
      }
    };
  });
  return Object.freeze({
    ...sdk,
    captureRequest() {
      const request = sdk.captureRequest();
      contexts.set(request.id, describeSlidesRequest(document, identity));
      return request;
    },
    releaseRequest(requestId: string) {
      contexts.delete(requestId);
      sdk.releaseRequest(requestId);
    },
    describeRequest: (requestId: string) => contexts.get(requestId),
    instructions: composeQuireAiSlidesInstructions
  });
}

/**
 * @param document - Slide document port.
 * @param documentId - Application document identity.
 * @param tools - Creates the tools of a request.
 * @returns Request store; slide requests carry no text selection.
 */
function createSlidesRequests(document: QuireAiSlidesDocument, documentId: string, tools: () => readonly QuireDocumentTool[]): QuireDocumentSdkEngineRequests {
  const requests = new Map<string, DocumentRequestState>();
  let closed = false;
  return {
    capture() {
      if (closed || !document.isOpen()) throw new QuireDocumentSdkError("disposed", "The document SDK is closed.");
      const identity = Object.freeze({ id: uuidv4(), documentId, documentRevision: document.revision() });
      const state: DocumentRequestState = { identity, tools: tools(), selection: null };
      requests.set(identity.id, state);
      return state;
    },
    get(id) {
      const state = requests.get(id);
      if (closed || state === undefined) throw new QuireDocumentSdkError("stale-request", "The document request has expired.");
      return state;
    },
    release(id) { requests.delete(id); },
    destroy() {
      closed = true;
      requests.clear();
    }
  };
}

/**
 * Describes the deck and what the user is looking at, so short decks and requests about the
 * current slide need no read first.
 * @param document - Slide document port.
 * @param identity - Id table.
 * @returns Model-facing context.
 */
function describeSlidesRequest(document: QuireAiSlidesDocument, identity: QuireAiSlidesIdentity): string {
  const snapshot = document.read();
  const deck = renderQuireAiSlidesView(snapshot, identity, { limit: contextSlideLimit });
  const more = deck.next === undefined ? "" : `\n(first ${deck.listed} of ${deck.total} slides; call document_read with from="${deck.next}" for more)`;
  const { slide, shapes } = document.selection();
  const current = slide === null ? "none" : identity.slide(slide);
  const selected = slide === null || shapes.length === 0 ? "none" : shapes.map(shape => identity.shape(slide, shape)).join(", ");
  return `<document>\n${deck.text}${more}\n</document>\n<selection>\ncurrent slide: ${current}\nselected shapes: ${selected}\n</selection>`;
}

/**
 * Rewrites slide and shape ids in a reply into words people understand.
 * @param text - Reply text.
 * @param document - Slide document port.
 * @param identity - Id table.
 * @param language - Reply language.
 * @returns Reply without internal ids.
 */
function presentSlidesReply(text: string, document: QuireAiSlidesDocument, identity: QuireAiSlidesIdentity, language: "zh" | "en"): string {
  const slides = document.read().slides;
  return text.replace(/\b(?:[sb][0-9]+|u[0-9]+(?:\.[0-9]+)?)\b/gu, (match: string) => {
    const unit = identity.resolveUnit(match);
    if (unit !== undefined) {
      const index = slides.findIndex(slide => slide.key === unit.slide);
      if (index < 0) return language === "zh" ? "该页" : "that slide";
      return language === "zh" ? `第 ${index + 1} 张幻灯片的一组内容` : `a group of items on slide ${index + 1}`;
    }
    const resolved = identity.resolve(match);
    if (resolved === undefined) return match;
    const index = slides.findIndex(slide => slide.key === resolved.slide);
    if (index < 0) return language === "zh" ? "该页" : "that slide";
    if (resolved.shape === null) return language === "zh" ? `第 ${index + 1} 张幻灯片` : `slide ${index + 1}`;
    const shape = slides[index]!.shapes.find(item => item.id === resolved.shape);
    const role = shape?.placeholder === "title" || shape?.placeholder === "ctrTitle" ? ["标题", "title"]
      : shape?.pending !== undefined || shape?.failed !== undefined ? ["配图", "picture"]
      : shape?.kind === "table" ? ["表格", "table"] : shape?.kind === "chart" ? ["图表", "chart"] : ["文本框", "text box"];
    return language === "zh" ? `第 ${index + 1} 张幻灯片的${role[0]}` : `the ${role[1]} on slide ${index + 1}`;
  });
}
