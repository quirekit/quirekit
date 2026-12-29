import { LanguageDescription, LanguageSupport, StreamLanguage } from "@quirekit/cm-language";
import { Facet, type EditorState } from "@quirekit/cm-state";
import type { CodeLanguage, CodeLanguageInfo, SourceCodeLanguages } from "./types";

export const sourceCodeLanguages = Facet.define<SourceCodeLanguages, SourceCodeLanguages | undefined>({
  static: true,
  combine: catalogs => catalogs[0],
});

/** @param state - An editor state. @returns Mounted language metadata, absent on parser-only states. */
export function readCodeLanguages(state: EditorState): SourceCodeLanguages | undefined {
  return state.facet(sourceCodeLanguages);
}

const plain = new LanguageSupport(StreamLanguage.define({
  /** @param stream - Current code line. @returns No syntax classification for a failed/aborted loader. */
  token(stream) { stream.skipToEnd(); return null; },
}));

/**
 * Creates an instance-local lazy catalog; selection changes never initiate loads.
 * @param entries - Host language definitions. @param signal - Editor lifetime.
 * @param report - Host error boundary. @returns Parser lookup and a read-only view of the same names.
 */
export function codeLanguageCatalog(entries: readonly CodeLanguage[], signal: AbortSignal, report: (error: unknown) => void) {
  const names = new Map<string, { info: CodeLanguageInfo; parser: LanguageDescription }>();
  const languages: CodeLanguageInfo[] = [];
  for (const entry of entries) {
    const info = Object.freeze({ name: entry.name, ...(entry.label && { label: entry.label }),
      ...(entry.aliases && { aliases: Object.freeze([...entry.aliases]) }) });
    languages.push(info);
    const description = LanguageDescription.of({ name: entry.name, alias: [...entry.aliases ?? []],
      async load() {
        if (signal.aborted) return plain;
        try { const value = await entry.load(signal); return signal.aborted ? plain : value; }
        catch (error) { if (!signal.aborted) report(error); return plain; }
      },
    });
    for (const name of new Set([entry.name, ...entry.aliases ?? []].map(value => value.toLowerCase()))) {
      if (!name || /\s/u.test(name) || names.has(name)) throw new Error(`invalid-code-language: ${name}`);
      names.set(name, { info, parser: description });
    }
  }
  const metadata: SourceCodeLanguages = Object.freeze({
    entries: Object.freeze(languages),
    resolve: (name: string) => names.get(name.toLowerCase())?.info,
  });
  return { metadata, parser: (name: string) => names.get(name.toLowerCase())?.parser ?? null };
}
