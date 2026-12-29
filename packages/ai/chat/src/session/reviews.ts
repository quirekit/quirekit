import type { AiChatReview, AiChatReviewFact, AiChatWorkspaceOptions } from "../types";
import { publish } from "./state";
import type { ChatState } from "./types";

/** Newest reviews described to the model; older ones are long settled. */
const factLimit = 20;

/** @param review - Review. @returns Whether it covers everything one request changed, rather than one edit before it was written. */
const wholeRequest = (review: AiChatReview): boolean => review.preview.target?.kind === "request";

/** @param review - Review of a request. @returns Identity of its state; the document's own account wins over the card, which a reload closes. */
const stateKey = (review: AiChatReview): string => review.progress ? JSON.stringify(review.progress) : review.state;

/** @param text - Text to quote. @param limit - Longest quote. @returns One short line. */
function quote(text: string, limit: number): string {
  const characters = Array.from(text.replace(/\s+/gu, " ").trim());
  return characters.length > limit ? `${characters.slice(0, limit).join("")}…` : characters.join("");
}

/** @param state - Conversation. @param review - Review of a request. @returns What the model may be told about it. */
function describe(state: ChatState, review: AiChatReview): AiChatReviewFact {
  const { messages } = state.snapshot;
  const answer = messages.findIndex(message => message.id === review.messageId);
  const request = messages.slice(0, Math.max(0, answer)).reverse().find(message => message.role === "user");
  return {
    request: quote(request?.content ?? "", 80),
    changes: (review.preview.changes ?? []).map(change => quote(change.excerpt, 40)).filter(Boolean).slice(0, 3),
    decision: review.state,
    ...(review.progress ? { progress: review.progress } : {})
  };
}

/** Reviews handed to the model, to be marked once it really received them. */
export interface OfferedReviews {
  /** State of each review. */
  readonly facts: readonly AiChatReviewFact[];
  /** @param messageId - Answer that received them; a conversation branched earlier has not. */
  accept(messageId: string): void;
}

/**
 * Collects what became of the edits of earlier requests, as the document has them now.
 * @param state - Conversation.
 * @param changedOnly - Leave out what the model was already told.
 * @returns Facts in the order of their requests.
 */
export function offerReviews(state: ChatState, changedOnly: boolean): OfferedReviews {
  const offered = state.snapshot.reviews.filter(review => wholeRequest(review) && !(changedOnly && review.told?.state === stateKey(review))).slice(-factLimit);
  const keys = new Map(offered.map(review => [review.preview.id, stateKey(review)]));
  let accepted = false;
  return {
    facts: offered.map(review => describe(state, review)),
    accept(messageId) {
      if (accepted || keys.size === 0) return;
      accepted = true;
      publish(state, { reviews: state.snapshot.reviews.map(review => {
        const key = keys.get(review.preview.id);
        return key === undefined || review.told?.state === key ? review : { ...review, told: { state: key, messageId } };
      }) });
    }
  };
}

/**
 * Reads where the reviewed requests of a reopened conversation stand and keeps following them.
 * @param state - Conversation just shown.
 * @param document - Document SDK.
 */
export function followReviews(state: ChatState, document: Pick<AiChatWorkspaceOptions["document"], "followRequest">): void {
  if (document.followRequest === undefined || !state.snapshot.reviews.some(wholeRequest)) return;
  publish(state, { reviews: state.snapshot.reviews.map(review => {
    if (!wholeRequest(review)) return review;
    let progress: AiChatReview["progress"];
    try { progress = document.followRequest!(review.preview.operationId, review.progress); } catch { /* A closed document tells nothing. */ }
    return progress === undefined || JSON.stringify(progress) === JSON.stringify(review.progress) ? review : { ...review, progress };
  }) });
}
