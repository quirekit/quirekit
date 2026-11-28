import { OFDSourceError } from "../error";
import type { SourceToken } from "./types";

/**
 * Locates markup while respecting comments, CDATA, instructions, and quoted values.
 * @param text - Well-formed source XML with DTDs excluded.
 * @returns Markup intervals in source order.
 */
export function* sourceTokens(text: string): Generator<SourceToken> {
  let cursor = 0;
  while (true) {
    const start = text.indexOf("<", cursor);
    if (start < 0) {
      return;
    }

    const terminator = text.startsWith("<!--", start)
      ? "-->"
      : text.startsWith("<![CDATA[", start)
        ? "]]>"
        : text.startsWith("<?", start)
          ? "?>"
          : undefined;
    let end: number;

    if (terminator) {
      const position = text.indexOf(terminator, start + 2);
      if (position < 0) {
        throw new OFDSourceError("Unclosed XML markup.");
      }
      end = position + terminator.length;
    } else {
      end = endOfTag(text, start);
    }

    yield { start, end, raw: text.slice(start, end) };
    cursor = end;
  }
}

/**
 * Finds a tag's end without treating a quoted greater-than sign as markup.
 * @param text - Complete XML source.
 * @param start - Opening angle bracket offset.
 * @returns Exclusive tag end offset.
 */
function endOfTag(text: string, start: number): number {
  let quote = "";
  for (let cursor = start + 1; cursor < text.length; cursor++) {
    const value = text[cursor]!;
    if (quote) {
      if (value === quote) {
        quote = "";
      }
    } else if (value === '"' || value === "'") {
      quote = value;
    } else if (value === ">") {
      return cursor + 1;
    }
  }
  throw new OFDSourceError("Unclosed XML tag.");
}

/**
 * Decodes only XML's predefined and numeric entities; custom entities are unsupported.
 * @param text - Source attribute or character data.
 * @returns Decoded Unicode string.
 */
export function decodeSourceEntities(text: string): string {
  return text.replace(/&([^;\s]+);/gu, (_, entity: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (Object.hasOwn(named, entity)) {
      return named[entity]!;
    }
    if (!/^#(?:[0-9]+|x[0-9a-f]+)$/iu.test(entity)) {
      throw new OFDSourceError(`Unsupported XML entity: ${entity}`);
    }

    const code =
      entity[1]?.toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));

    if (
      !(
        code === 9 ||
        code === 10 ||
        code === 13 ||
        (code >= 32 && code <= 0xd7ff) ||
        (code >= 0xe000 && code <= 0xfffd) ||
        (code >= 0x10000 && code <= 0x10ffff)
      )
    ) {
      throw new OFDSourceError("Invalid XML character reference.");
    }
    return String.fromCodePoint(code);
  });
}
