import type { AiChatTaskPart } from "../../types";
import type { QuireKitChatReasoningPart, QuireKitChatToolPart } from "@quirekit/ui";

/** Kind of work a step did, for the one-line summary. */
export type ProcessActivity = "think" | "read" | "edit" | "draft" | "unchanged" | "attachment" | "guide" | "page" | "other";

/** One thought or tool call in the assistant timeline. */
export interface ProcessStep {
  /** Inspectable presentation. */
  readonly part: QuireKitChatReasoningPart | QuireKitChatToolPart;
  /** Kind of work. */
  readonly activity: ProcessActivity;
  /** What the step does while it runs, such as "Reading the document". */
  readonly current: string;
  /** Name of the host's own tool, counted by itself in the summary. */
  readonly name?: string | undefined;
  /** Failed or partial work stays visible beside the summary. */
  readonly attention: boolean;
  /** Start in milliseconds since the Unix epoch, when recorded. */
  readonly startedAt?: number | undefined;
  /** End in milliseconds since the Unix epoch, when recorded. */
  readonly endedAt?: number | undefined;
}

/** An uninterrupted sequence before the next answer, review or question. */
export interface ProcessSequence {
  /** Message containing these steps. */
  readonly messageId: string;
  /** Steps in first-arrival order, including any still in flight. */
  readonly steps: readonly ProcessStep[];
}

/** How one tool reads to people. */
export interface DocumentToolText {
  /** Chinese title. */
  readonly zh: string;
  /** English title. */
  readonly en: string;
  /** English progressive form while it runs; Chinese adds 正在 to the title. */
  readonly running: string;
  /** Registry icon. */
  readonly icon: string;
  /** Kind of work for the summary. */
  readonly activity: ProcessActivity;
}

/** One tool as the conversation shows it. */
export interface ToolView {
  /** What it does. */
  readonly title: string;
  /** What it says while it runs. */
  readonly current: string;
  /** Registry icon, when it has one of its own. */
  readonly icon?: string | undefined;
  /** Kind of work for the summary. */
  readonly activity: ProcessActivity;
  /** Whether the host described it. */
  readonly own: boolean;
}

/** What an operation did to the document. */
export interface DocumentOutcome {
  /** Outcome worth reading beside the tool title. A plain write needs none. */
  readonly label?: string | undefined;
  /** Kind of work when it differs from the tool's usual one. */
  readonly activity?: ProcessActivity | undefined;
  /** Whether requested edits were skipped. */
  readonly partial?: boolean | undefined;
}

/** Progress of the plan belonging to an assistant answer. */
export interface ChatPlan extends AiChatTaskPart {
  /** Whether any live plan controls have ended. */
  readonly settled: boolean;
  /** Answer to continue when restoring one unfinished step. */
  readonly messageId: string;
}

/** Work whose time is shown. */
export interface TimedWork {
  /** Start in milliseconds since the Unix epoch; absent when it was not recorded. */
  readonly startedAt?: number | undefined;
  /** End in milliseconds since the Unix epoch; absent while running or when it was not recorded. */
  readonly endedAt?: number | undefined;
  /** Whether the time still counts up. */
  readonly running: boolean;
}
