import type { OcrScope } from "@quirekit/ocr";

/** The only model information shown while approving a recognition request. */
export interface QuireAiOcrChoice {
  /** Catalog identifier scoped to the current configuration. */
  readonly value: string;
  /** Provider name and model label. */
  readonly label: string;
  /** Destination origin without credential, path or query data. */
  readonly origin: string;
}

/** A single document operation pending the user's choice. */
export interface QuireAiOcrPrompt {
  /** Compatible vision providers for the current document. */
  readonly choices: QuireAiOcrChoice[];
  /** Previously selected compatible model or the first available choice. */
  readonly initial: string;
  /** Pages requested by the user. */
  readonly scope: OcrScope;
  /** @param id - Vision profile, empty string for on-device recognition or null to cancel. */
  choose(id: string | null): void;
}

/** @param prompt - One approval request. @returns A function to remove the controls on completion or abort. */
export type QuireAiOcrPresenter = (prompt: QuireAiOcrPrompt) => () => void;
