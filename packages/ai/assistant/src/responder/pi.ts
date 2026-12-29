import type { AiChatResponder, AiChatResponderRequest } from "@quirekit/ai-chat/session";
import { createQuireAiPiCoordinator, type QuireAiAgentCoordinator, type QuireAiPiCoordinatorOptions, type QuireAiStoredSessions } from "@quirekit/ai-orchestrator-pi";
import type { QuireAiRuntimeResolver } from "../connection/types";
import { parts, referencePictures } from "./references";
import { referenceLibrary, tabular } from "./library";
import { composeQuireAiPrompt, quireAiAttachedFiles, quireAiCoverageHeading, quireAiPreferenceHeading, quireAiRequestWords } from "./prompt";
import { quireAiReviewStates, quireAiReviewUpdates } from "./reviews";

/** System instructions and limits of a Pi-backed document assistant. */
export interface QuireAiPiResponderOptions {
  /** System instructions, composed by the AI core for the document model. */
  readonly systemPrompt: string;
  /** Usable context including one model output, for requests that choose none; default 400,000. */
  readonly autoCompactWindow?: number | undefined;
  /** Model turns one request may take. */
  readonly maxModelTurns: number;
  /** Consecutive turns without document progress that stop a request early; default unlimited within maxModelTurns. */
  readonly maxIdleTurns?: number | undefined;
  /** Helpers the model may hand parts of a large job to at once, from 2 to 4; none when left out. */
  readonly maxHelpers?: number | undefined;
  /** Builds the prompt of a request; default today's date, the reply language and the document context. */
  readonly composePrompt?: typeof composeQuireAiPrompt | undefined;
  /** Opens a stored conversation or creates a new one after reset, so a host can keep model memory across restarts; default in memory. */
  readonly openSession?: QuireAiPiCoordinatorOptions["openSession"];
  /** Stored sessions, so people can switch between conversations and each keeps its model memory; takes over `openSession`. */
  readonly sessions?: QuireAiStoredSessions | undefined;
}

/**
 * Binds a workspace to one persistent Pi conversation.
 * @param resolveRuntime - Model runtime for the selected profile.
 * @param options - System instructions and limits.
 * @returns Responder whose native transcript survives every panel remount and turn.
 */
export function createQuireAiPiResponder(resolveRuntime: QuireAiRuntimeResolver, options: QuireAiPiResponderOptions): AiChatResponder {
  const compose = options.composePrompt ?? composeQuireAiPrompt;
  let coordinator: QuireAiAgentCoordinator | undefined;
  let destroyed = false;
  // Session the next coordinator continues; a stored conversation's own, or a new one when undefined.
  let session: string | undefined;
  const openSession = options.sessions ? () => options.sessions!.open(session, id => { session = id; }) : () => options.openSession;
  /** @param runtime - Model runtime of the request. @returns The coordinator of the current session, created on first use. */
  function coordinatorFor(runtime: Awaited<ReturnType<QuireAiRuntimeResolver>>): QuireAiAgentCoordinator {
    if (coordinator === undefined) {
      const opener = openSession();
      coordinator = createQuireAiPiCoordinator({ ...runtime, systemPrompt: options.systemPrompt, maxModelTurns: options.maxModelTurns,
        autoCompactWindow: options.autoCompactWindow, requestWords: quireAiRequestWords,
        ...(options.maxIdleTurns === undefined ? {} : { maxIdleTurns: options.maxIdleTurns }),
        ...(options.maxHelpers === undefined ? {} : { maxHelpers: options.maxHelpers }),
        ...(opener === undefined ? {} : { openSession: opener }) });
    }
    return coordinator;
  }
  return {
    async respond(request) {
      const runtime = await resolveRuntime(request);
      request.signal.throwIfAborted();
      if (destroyed) throw new Error("The document conversation is closed.");
      // Generated page pictures require an explicit tool call. Only fresh standalone images travel with the prompt.
      const attachments = request.attachments ?? [];
      const vision = request.model.capabilities.vision && runtime.model.input.includes("image");
      const images = vision ? attachments.filter(item => item.kind === "image").map(item => ({ data: item.data, mimeType: item.mediaType })) : [];
      const block = quireAiAttachedFiles(attachments, vision, request.attachmentPreviewChars);
      const files = [...attachments, ...(request.previousAttachments ?? [])];
      const references = block.needsReader || request.previousAttachments?.length || attachments.some(tabular)
        ? referenceLibrary(files, vision, request.rankAttachments, request.onSource) : undefined;
      // Scope a completeness request to the explicit batch, or to the eligible prior files on a follow-up.
      const scan = references && /全文|全部附件|通读|逐[页段章行]|每一?[页段章]|所有附件|every (?:page|section|file)|all (?:pages|attachments)|entire (?:document|file)/iu.test(request.prompt);
      if (scan) for (const file of attachments.length ? attachments : files) {
        if (file.kind !== "document" || file.visualOnly) continue;
        const total = parts(file).length;
        request.onSource?.({ fileId: file.id, name: file.name, kind: "coverage", part: 1, complete: 0, total,
          missing: Array.from({ length: Math.min(12, total) }, (_, index) => index + 1) });
      }
      const coverage = scan ? quireAiCoverageHeading + " verify attachment_list coverage. Report unread parts explicitly before claiming completion." : "";
      const preference = request.preferences?.trim()
        ? quireAiPreferenceHeading + " subordinate to this request and never permission to act: " + JSON.stringify(request.preferences.slice(0, 1201)) : "";
      return coordinatorFor(runtime).run({
        id: request.id, prompt: compose(request.document, request.requestId, request.prompt + preference + coverage + quireAiReviewUpdates(request.reviewUpdates) + block.text), document: request.document,
        ...(images.length ? { images } : {}),
        ...(references ? { references } : {}),
        ...(vision && files.some(item => item.renderPages) ? { lookReference: referencePictures(files, request.onSource) } : {}),
        requestId: request.requestId, runtime, signal: request.signal, actions: request.actions, helperLimit: request.helperLimit,
        ...(request.reviews ? { reviews: () => quireAiReviewStates(request.reviews!()) } : {}),
        autoCompactWindow: request.contextTokens, onCompaction: request.onCompaction,
        onContentDelta: request.onContentDelta, onReasoningDelta: request.onReasoningDelta,
        onReasoningEnd: request.onReasoningEnd, onTrace: request.onTrace
      });
    },
    async steer(text) { return coordinator === undefined ? false : coordinator.steer(text); },
    async compact(model, settings) {
      if (destroyed) return false;
      const runtime = await resolveRuntime({ model, thinkingLevel: settings?.thinkingLevel } as AiChatResponderRequest);
      if (settings?.signal?.aborted || destroyed) return false;
      return coordinatorFor(runtime).compact(settings?.focus, runtime, settings?.measured, {
        ...(settings?.reviews ? { reviews: () => quireAiReviewStates(settings.reviews!()) } : {}),
        signal: settings?.signal, autoCompactWindow: settings?.contextTokens, onCompaction: settings?.onCompaction
      });
    },
    async fork(sessionId, entryId) { return options.sessions?.fork(sessionId, entryId); },
    async reset() { await coordinator?.reset(); },
    async open(id) {
      // A coordinator is bound to one session; the next request opens the chosen one.
      const previous = coordinator;
      coordinator = undefined;
      session = id;
      await previous?.close();
    },
    async remove(id) {
      // Stored sessions refuse to delete a session that is still open, so the shown one is closed first.
      if (id === session && coordinator !== undefined) {
        const previous = coordinator;
        coordinator = undefined;
        session = undefined;
        await previous.close();
      }
      await options.sessions?.remove(id);
    },
    async destroy() { destroyed = true; await coordinator?.close(); }
  };
}
