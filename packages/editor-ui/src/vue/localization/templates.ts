import { fillPlaceholders } from "./placeholders";

/** One translation whose source text has `{n}` placeholders, compiled for matching finished messages. */
interface CompiledTemplate {
  /** Matches a finished source message and captures each placeholder value. */
  readonly pattern: RegExp;
  /** Placeholder index of each capture group, in order. */
  readonly indexes: readonly number[];
  /** Translated text with the same placeholders. */
  readonly copy: string;
  /** Whether the entry has no Chinese text of its own, such as `{0}：{1}`, and depends on its values being understood. */
  readonly composed: boolean;
  /** Whether the entry is a short one marked with `messageContext`. */
  readonly marked: boolean;
}

/**
 * Context marking a short entry as a whole message, as in `"message\u0004缺少 {0}"`.
 * Without it, entries below `minimumAnchors` translate only calls that pass their values.
 */
const messageContext = "message\u0004";

/** Chinese characters and full-width marks an entry needs besides its placeholders to match finished messages. */
const minimumAnchors = 4;

/**
 * @param source - Entry text with placeholders.
 * @returns Chinese characters and full-width punctuation outside the placeholders, which anchor a match.
 */
function anchors(source: string): number {
  const literal = source.replace(/\{\d+\}/gu, "");
  if (!/\p{Script=Han}/u.test(literal)) return 0;
  return literal.match(/[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/gu)?.length ?? 0;
}

/** @param text - Text to inspect. @returns Whether it contains Chinese characters. */
function hasChinese(text: string): boolean {
  return /\p{Script=Han}/u.test(text);
}

/** Finished messages remembered per catalog before the cache is cleared. */
const cacheLimit = 500;

/**
 * Translates finished messages, such as errors built by headless packages, through placeholder entries.
 * `"无法读取文件“{0}”。"` translates `"无法读取文件“a.ofd”。"`; captured values are translated once more.
 *
 * @param english - Translations indexed by their Chinese text.
 * @returns Lookup returning the English text, or undefined when no entry matches.
 */
export function createEnglishMessageLookup(english: ReadonlyMap<string, string>): (message: string) => string | undefined {
  let templates: CompiledTemplate[] | undefined;
  const finished = new Map<string, string | undefined>();

  /** @returns Placeholder entries with enough Chinese text, compiled on first use, specific entries first: unmarked, then marked ones starting with text, then by length. */
  function compiled(): CompiledTemplate[] {
    templates ??= [...english]
      .map(([key, copy]) => {
        const marked = key.startsWith(messageContext);
        return { source: marked ? key.slice(messageContext.length) : key, copy, marked };
      })
      // Short entries such as `上移{0}` would half-translate unrelated messages that only share a prefix.
      .filter(({ source, marked }) => /\{\d+\}/u.test(source) && (marked || anchors(source) >= minimumAnchors))
      .sort((a, b) => Number(a.marked) - Number(b.marked)
        || (a.marked ? Number(a.source.startsWith("{")) - Number(b.source.startsWith("{")) : 0)
        || b.source.length - a.source.length)
      .map(({ source, copy, marked }) => {
        const indexes: number[] = [];
        const body = source.split(/(\{\d+\})/u).map(part => {
          const placeholder = /^\{(\d+)\}$/u.exec(part);
          if (!placeholder) return part.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
          indexes.push(Number(placeholder[1]));
          return "([\\s\\S]+?)";
        }).join("");
        return { pattern: new RegExp(`^${body}$`, "u"), indexes, copy, composed: anchors(source) === 0, marked };
      });
    return templates;
  }

  /**
   * @param message - Finished source message.
   * @param marked - Whether to try the marked short entries or the others.
   * @returns English text from the first matching entry.
   */
  function translateTemplate(message: string, marked: boolean): string | undefined {
    for (const template of compiled()) {
      if (template.marked !== marked) continue;
      const match = template.pattern.exec(message);
      if (!match) continue;
      // The first value names the subject, such as a file; the rest must be understood or the message stays whole.
      if (template.composed && match.slice(2).some(value => hasChinese(value) && lookup(value) === undefined)) continue;
      // Captures are strictly shorter than the message, so translating them terminates.
      return fillPlaceholders(template.copy, index => {
        const value = match[template.indexes.indexOf(index) + 1];
        return value === undefined ? undefined : lookup(value) ?? value;
      });
    }
    return undefined;
  }

  /**
   * @param message - Finished source message.
   * @returns English lines, or an English list when every part of a full-width semicolon list is understood.
   */
  function translateParts(message: string): string | undefined {
    if (message.includes("\n")) {
      const lines = message.split("\n"), translated = lines.map(line => lookup(line));
      return translated.some(line => line !== undefined) ? lines.map((line, index) => translated[index] ?? line).join("\n") : undefined;
    }
    if (!message.includes("；")) return undefined;
    const parts = message.split("；").map(part => lookup(part) ?? (hasChinese(part) ? undefined : part));
    return parts.every(part => part !== undefined) ? parts.join("; ") : undefined;
  }

  /**
   * @param message - Finished source message.
   * @returns English text, or undefined when neither an exact nor a placeholder entry matches.
   */
  function lookup(message: string): string | undefined {
    const exact = english.get(message);
    if (exact !== undefined) return exact;
    if (finished.has(message)) return finished.get(message);
    const result = translateTemplate(message, false) ?? translateParts(message) ?? translateTemplate(message, true);
    if (finished.size >= cacheLimit) finished.clear();
    finished.set(message, result);
    return result;
  }

  return lookup;
}
