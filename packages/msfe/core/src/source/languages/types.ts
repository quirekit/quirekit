import type { LanguageSupport } from "@quirekit/cm-language";

/** Immutable information for editing a fenced language without loading its parser. */
export interface CodeLanguageInfo {
  /** Exact case-insensitive fence language name. */
  readonly name: string;
  /** Additional exact info-string names, such as ts or js. */
  readonly aliases?: readonly string[];
  /** Optional localized display name. The fence still stores the canonical name or alias. */
  readonly label?: string;
}

/** Host-owned lazy language parsed by the canonical Markdown mixed parser. */
export interface CodeLanguage extends CodeLanguageInfo {
  /** @param signal - Editor lifetime; dynamic imports may finish after cancellation. @returns Language parser support. */
  readonly load: (signal: AbortSignal) => Promise<LanguageSupport>;
}

/** Instance-local metadata sharing the mixed parser's exact names and aliases. */
export interface SourceCodeLanguages {
  /** Host-declared languages in declaration order, without load callbacks. */
  readonly entries: readonly CodeLanguageInfo[];
  /** @param name - One complete fence identifier. @returns The matching canonical entry, if configured. */
  resolve(name: string): CodeLanguageInfo | undefined;
}
