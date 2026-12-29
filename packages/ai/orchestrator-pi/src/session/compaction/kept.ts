import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { QuireAiPiKeptContext, QuireAiPiKeptPlan } from "../../types";
import { skillHeading } from "./continuation";

const open = "\n\n<kept-context>\n";
const close = "\n</kept-context>";
const heading = "The person's earlier requests in their own words, oldest first. They are history: a later instruction wins over an earlier one.";
const reviewHeading = "State of your earlier edits when this summary was written, read from the document. A later report wins:";
const planHeading = "Plan of the unfinished task as last reported:";
/** Most tokens one earlier request may take; the middle of a longer one is left out. */
const requestLimit = 1_000;
const encoder = new TextEncoder();

/** @param text - Kept text. @returns Approximate tokens, at the four UTF-8 bytes used for the other estimates. */
function size(text: string): number {
  return Math.ceil(encoder.encode(text).length / 4);
}

/**
 * @param text - One earlier request.
 * @param limit - Tokens it may take.
 * @returns The request, or its beginning and end with the omission stated.
 */
function shorten(text: string, limit: number): string {
  if (size(text) <= limit) return text;
  const characters = Array.from(text);
  // Scale by this text's own density, leaving room for the omission note.
  const kept = Math.max(2, Math.floor(characters.length * Math.max(0, limit - 16) / size(text)));
  const head = Math.ceil(kept / 2);
  const tail = kept - head;
  return `${characters.slice(0, head).join("")}\n[${characters.length - kept} characters omitted]\n${characters.slice(-tail).join("")}`;
}

/** @param message - User message. @returns Its text parts. */
function userText(message: AgentMessage): string {
  if (message.role !== "user") return "";
  return typeof message.content === "string" ? message.content
    : message.content.flatMap(part => part.type === "text" ? [part.text] : []).join("\n");
}

/**
 * Reads the plan the running task last reported. A request after a finished answer starts another task, so an older
 * plan is dropped there; one after a stopped or failed answer may still continue it.
 * It is kept even while the recent messages still report it, so people always see where the task stands.
 * @param messages - Whole conversation, oldest first.
 * @returns Unfinished plan.
 */
function unfinishedPlan(messages: readonly AgentMessage[]): QuireAiPiKeptPlan | undefined {
  const failed = new Set(messages.flatMap(message => message.role === "toolResult" && message.isError ? [message.toolCallId] : []));
  let steps: string[] = [];
  let completed = 0;
  let answered = false;
  for (const message of messages) {
    if (message.role === "user" && answered) steps = [];
    if (message.role !== "assistant") continue;
    answered = message.stopReason === "stop";
    for (const part of message.content) {
      if (part.type !== "toolCall" || part.name !== "update_plan" || failed.has(part.id)) continue;
      const input = part.arguments as { steps?: unknown; completed?: unknown };
      if (Array.isArray(input.steps)) steps = input.steps.filter((step): step is string => typeof step === "string");
      completed = typeof input.completed === "number" ? input.completed : 0;
    }
  }
  if (completed >= steps.length) return undefined;
  return { done: steps.slice(0, completed), remaining: steps.slice(completed) };
}

/**
 * Chooses what stays beside the summary. The choice is always made from the original transcript, so repeated
 * compactions never copy from an earlier copy.
 * @param messages - Whole conversation, oldest first.
 * @param tail - Recent messages that stay word for word; they are the end of the same conversation.
 * @param window - Model capacity in tokens.
 * @param words - Reads the person's own words from a composed user message.
 * @returns Earlier requests within budget, oldest first, and the unfinished plan.
 */
export function keepContext(messages: readonly AgentMessage[], tail: readonly AgentMessage[], window: number,
  words: (text: string) => string = text => text): QuireAiPiKeptContext {
  const users = messages.filter(message => message.role === "user");
  // The tail holds the newest user messages. Position identifies them; equal text sent twice is still two requests.
  const recent = tail.filter(message => message.role === "user").length;
  const earlier = users.slice(0, Math.max(0, users.length - recent)).map(message => words(userText(message)).trim()).filter(Boolean);
  let budget = Math.min(8_000, Math.floor(window * 0.04));
  const chosen: string[] = [];
  const [first, ...later] = earlier;
  if (first !== undefined) {
    const text = shorten(first, Math.min(requestLimit, budget));
    budget -= size(text);
    for (const request of later.reverse()) {
      const next = shorten(request, requestLimit);
      if (size(next) > budget) break;
      budget -= size(next);
      chosen.unshift(next);
    }
    chosen.unshift(text);
  }
  const plan = unfinishedPlan(messages);
  return { requests: chosen, ...(plan ? { plan } : {}) };
}

/** @param kept - Chosen context. @param reviews - State of the reviewed edits, one line each. @returns Block placed at the very end of a summary, or nothing when there is nothing to keep. */
export function writeKept(kept: QuireAiPiKeptContext, reviews: readonly string[] = []): string {
  const lines = [
    // One JSON string per line: readable for the model, and no request can close the block early.
    ...(kept.requests.length ? [heading, ...kept.requests.map(request => JSON.stringify(request))] : []),
    ...(reviews.length ? [reviewHeading, ...reviews.map(line => `- ${line.replace(/\s+/gu, " ")}`)] : []),
    ...(kept.plan ? [planHeading, JSON.stringify(kept.plan)] : [])
  ];
  return lines.length ? open + lines.join("\n") + close : "";
}

/**
 * @param text - Stored summary, or a native request quoting one.
 * @returns The same text without the kept block, which the next compaction chooses again.
 */
export function withoutKept(text: string): string {
  const start = text.indexOf(open);
  const end = text.indexOf(close, start);
  return start < 0 || end < 0 ? text : text.slice(0, start) + text.slice(end + close.length);
}

/** What the native harness writes around the parts of a split turn: a stand-in for missing history, and a heading. */
const splitTurn = /^(?:No prior history\.|([\s\S]*?))\n\n---\n\n\*\*Turn Context \(split turn\):\*\*\n\n/u;

/** @param text - Stored summary. @returns The model's own words, without internal skill references, and the context kept beside them. */
export function readKept(text: string): QuireAiPiKeptContext & { readonly summary: string } {
  const summary = withoutKept(text).split(skillHeading)[0]!.replace(splitTurn, (_, history?: string) => history ? `${history}\n\n` : "");
  const start = text.indexOf(open);
  if (start < 0) return { summary, requests: [] };
  const lines = text.slice(start + open.length).split("\n");
  const requests = lines.filter(line => line.startsWith("\"")).map(line => JSON.parse(line) as string);
  // Review states are for the model; people see them on the review cards.
  const plan = lines.find(line => line.startsWith("{"));
  return { summary, requests, ...(plan ? { plan: JSON.parse(plan) as QuireAiPiKeptPlan } : {}) };
}
