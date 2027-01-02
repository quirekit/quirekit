import type { AiChatModelDescriptor, AiChatResponder, AiChatThinkingLevel, AiChatWorkspaceOptions } from "@quirekit/ai-chat/session";
import type { QuireAiDiagramRequest } from "@quirekit/ai-runtime/diagram";
import type { QuireAiPageOutlineEntry, QuireAiPageOutlineRequest } from "@quirekit/ai-runtime/outline";
import type { QuireAiPageProofreadingReport, QuireAiPageProofreadingRequest, QuireAiPageReadingResult, QuireAiPageReadingSource,
  QuireAiPageTranslationRequest } from "@quirekit/ai-runtime/reading";
import type { QuireAiModelConnection } from "../connection/types";

/** Model access shared by every AI action of a page-based editor. `createQuireAiProviderHost` returns a matching value. */
export interface QuireAiPageProviderHost {
  /** @returns The models the application offers now. */
  readonly connection: () => Promise<QuireAiModelConnection>;
  /** Callbacks run after the application changes its models; open panels add and remove their own. */
  readonly mounted?: Set<() => void> | undefined;
  /** Opens the application's model settings. Left out, the panel has no settings entry. */
  readonly configure?: (() => void) | undefined;
  /** Remembers the chosen model. Left out, the choice lasts for the page visit. */
  readonly storage?: Storage | undefined;
  /** @returns Language of the message shown while no model is connected; Simplified Chinese when left out. */
  readonly locale?: (() => "zh-CN" | "en") | undefined;
}

/** Models and actions of one reading conversation. */
export interface QuireAiPageConnection extends Pick<AiChatWorkspaceOptions,
  "primaryModel" | "availableModels" | "modelSelectionStore" | "providerStatus" | "providerSettings" | "documentKey" | "conversations"> {
  /** Reads the captured pages with the chosen model; absent while no model is connected. */
  readonly read?: (source: QuireAiPageReadingSource, model: AiChatModelDescriptor, thinking?: AiChatThinkingLevel) =>
    Promise<QuireAiPageReadingResult>;
  /** @returns A responder that may propose page edits for the person to approve. */
  createEditor?(): AiChatResponder;
}

/** Everything `PdfEditor` needs for its AI actions, named like its properties. */
export interface QuireAiPageProviders {
  /**
   * @param signal - Ends when the document closes.
   * @param reconnect - Called after the models change.
   * @param documentKey - Identity its conversations are stored under.
   * @returns Models and actions of the assistant panel.
   */
  readonly connectReading: (signal: AbortSignal, reconnect: () => void, documentKey?: string) => Promise<QuireAiPageConnection>;
  /** @param source - Pages to check. @returns Suggestions whose quotations were found on the page. */
  readonly proofread: (source: Omit<QuireAiPageProofreadingRequest, "model">) => Promise<QuireAiPageProofreadingReport>;
  /** @param source - Pages and target language. @returns Completion after every page is delivered. */
  readonly translate: (source: Omit<QuireAiPageTranslationRequest, "model">) => Promise<void>;
  /** @param source - Page text. @returns Headings that exist on their pages. */
  readonly generateOutline: (source: Omit<QuireAiPageOutlineRequest, "model">) => Promise<readonly QuireAiPageOutlineEntry[]>;
  /** @param source - Selected text and diagram schema. @returns The model's diagram patch, checked by the editor. */
  readonly generateDiagram: (source: Omit<QuireAiDiagramRequest, "model">) => Promise<Record<string, unknown>>;
}

