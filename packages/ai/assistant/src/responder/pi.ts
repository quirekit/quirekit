import type { AiChatResponder, AiChatResponderRequest } from "@quirekit/ai-chat";
import { createQuireAiPiCoordinator, type QuireAiAgentCoordinator, type QuireAiPiCoordinatorOptions, type QuireAiStoredSessions } from "@quirekit/ai-orchestrator-pi";
import type { QuireAiRuntimeResolver } from "../connection/types";
import { composeQuireAiPrompt, quireAiAttachedFiles } from "./prompt";

/** System instructions and limits of a Pi-backed document assistant. */
export interface QuireAiPiResponderOptions {
  /** System instructions, composed by the AI core for the document model. */
  readonly systemPrompt: string;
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
      // Text files are read into the request; images go to the model only when it reads them.
      const attachments = request.attachments ?? [];
      const images = request.model.capabilities.vision ? attachments.filter(item => item.kind === "image").map(item => ({ data: item.data, mimeType: item.mediaType })) : [];
      return coordinatorFor(runtime).run({
        id: request.id, prompt: compose(request.document, request.requestId, `${request.prompt}${quireAiAttachedFiles(attachments)}`), document: request.document,
        ...(images.length ? { images } : {}),
        requestId: request.requestId, runtime, signal: request.signal,
        onContentDelta: request.onContentDelta, onReasoningDelta: request.onReasoningDelta, onTrace: request.onTrace
      });
    },
    async steer(text) { return coordinator === undefined ? false : coordinator.steer(text); },
    async compact(model) {
      if (destroyed) return false;
      const runtime = await resolveRuntime({ model } as AiChatResponderRequest);
      return coordinatorFor(runtime).compact();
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
