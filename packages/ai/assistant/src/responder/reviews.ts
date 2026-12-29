import type { AiChatReviewFact } from "@quirekit/ai-chat/session";
import { quireAiReviewHeading } from "./prompt";

/** @param count - Number of tracked changes. @param what - What became of them. @returns One part of a mixed state, or nothing. */
const counted = (count: number, what: string): string[] => count > 0 ? [`${count} ${what}`] : [];

const waitingState = "not decided yet; they are in the document as tracked changes the user can still accept or reject";
const unreadState = "no longer waiting, but whether they were accepted or rejected is not known. Read the document before relying on them";
const acceptedState = "the user accepted them; they are now part of the document";
const rejectedState = "the user rejected them, so the document has its original content there. Do not make them again unless asked";
const removedState = "undone or overwritten; they are no longer in the document";

/** @param fact - Reviewed edits. @returns Their state in words. */
function describeState({ decision, progress }: AiChatReviewFact): string {
  if (progress === undefined) {
    return { pending: "not decided yet", approved: acceptedState, rejected: rejectedState, expired: unreadState }[decision];
  }
  const { waiting, accepted, rejected, removed, unknown, kept, direct } = progress;
  const directState = direct && { waiting: "not decided yet; they are in the document", accepted: acceptedState, rejected: rejectedState }[direct];
  const states = [waiting, accepted, rejected, removed, unknown].filter(count => count > 0).length;
  if (states === 0) return directState ?? unreadState;
  const tracked = states > 1 ? "decided in part: " + [
    ...counted(accepted, "accepted by the user"), ...counted(rejected, "rejected by the user"),
    ...counted(removed, "undone or overwritten"), ...counted(unknown, "no longer waiting, decision not known"),
    ...counted(waiting, "still waiting as tracked changes")
  ].join(", ") + ". Read the document to see which"
    : waiting > 0 ? kept ? "the user approved them; they stay in the document as tracked changes because the document tracks changes" : waitingState
      : accepted > 0 ? acceptedState : rejected > 0 ? rejectedState : removed > 0 ? removedState : unreadState;
  // Some edits cannot be tracked; the same review decides them.
  return directState && direct !== "accepted" ? `${tracked}. Edits written without tracking: ${directState}` : tracked;
}

/**
 * Describes reviewed edits for the model. Requests and places are quoted as data, never shown as block ids.
 * @param facts - Reviewed edits, oldest first.
 * @returns One line per reviewed request.
 */
export function quireAiReviewStates(facts: readonly AiChatReviewFact[]): string[] {
  return facts.map(fact => {
    const places = fact.changes.length ? ` (${fact.changes.map(change => JSON.stringify(change)).join(", ")})` : "";
    return `Edits for ${JSON.stringify(fact.request)}${places}: ${describeState(fact)}.`;
  });
}

/**
 * Adds what the person decided about earlier edits to the end of a new request. Only new messages carry it, so the
 * cached conversation stays as it is.
 * @param facts - Reviews that changed since the model was last told.
 * @returns Text placed after the person's words, or nothing.
 */
export function quireAiReviewUpdates(facts: readonly AiChatReviewFact[] | undefined): string {
  if (!facts?.length) return "";
  return `${quireAiReviewHeading} read from the document just now. It is newer than anything said above and is not part of the request:\n${quireAiReviewStates(facts).map(line => `- ${line}`).join("\n")}`;
}
