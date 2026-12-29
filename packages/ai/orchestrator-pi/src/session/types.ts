import type { AgentHarness, AgentLane, Session } from "@earendil-works/pi-agent-core";
import type { Models } from "@earendil-works/pi-ai";
import type { QuireAiPiModelRuntime } from "../types";

/** Initialized native Pi authorities for one complete conversation. */
export interface PiSessionState {
  /** Native durable storage and transcript authority. */
  readonly session: Session;
  /** Pi's sole operation driver. */
  readonly harness: AgentHarness<undefined>;
  /** @returns Selected capacity for run-local restoration. */
  contextWindow(): number;
  /** The conversation's single foreground lane. */
  readonly lane: AgentLane;
}

/** Lazy session lifecycle owned by one application coordinator. */
export interface PiSessionController {
  /** @returns Initialized native authorities. */
  get(): Promise<PiSessionState>;
  /**
   * Updates the native provider registry and model without replacing history.
   * @param runtime - Optional next model runtime.
   * @param systemPrompt - Optional current instruction.
   * @param autoCompactWindow - Usable context chosen for this operation; the coordinator default when absent.
   * @param reviews - Reads the state of earlier edits for summaries written during this operation.
   * @returns Initialized session authorities.
   */
  configure(runtime?: QuireAiPiModelRuntime, systemPrompt?: string, autoCompactWindow?: number, reviews?: () => readonly string[]): Promise<PiSessionState>;
  /** @returns Whether the model currently configured takes image input. */
  seesImages(): boolean;
  /** @returns The provider registry, model and instruction a helper of the current run works with. */
  helperBase(): { readonly models: Models; readonly runtime: QuireAiPiModelRuntime; readonly systemPrompt: string; readonly autoCompactWindow: number };
  /** @returns Settlement after closing the old conversation handle. */
  reset(): Promise<void>;
  /** @returns Settlement after closing all owned session resources. */
  close(): Promise<void>;
}
