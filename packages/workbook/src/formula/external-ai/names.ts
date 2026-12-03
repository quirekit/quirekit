import type { WorkbookAiFunctionKind } from "./types";

/** Formula names written by the QuireKit workbench. */
export const workbookAiFormulaNames: Readonly<Record<WorkbookAiFunctionKind, string>> = Object.freeze({
  ask: "QUIREAI", classify: "QUIREAI.CLASSIFY", extract: "QUIREAI.EXTRACT",
  sentiment: "QUIREAI.SENTIANALYSIS", summarize: "QUIREAI.SUMMARIZE", translate: "QUIREAI.TRANSLATE"
});

const kinds = new Map(Object.entries(workbookAiFormulaNames).map(([kind, name]) => [name, kind as WorkbookAiFunctionKind]));

/** @param identifier - Original function token. @returns The operation for a known QuireKit or WPS AI name. */
export function workbookAiFormulaKind(identifier: string): WorkbookAiFunctionKind | undefined {
  const name = identifier.toUpperCase().replace(/^(?:_XLFN\.|_WPSFN\.)/u, "").replace(/^WPSAI(?=\.|$)/u, "QUIREAI");
  return kinds.get(name);
}
