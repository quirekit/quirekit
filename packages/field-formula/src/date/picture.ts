import type { FieldDatePart } from "../types";

/** Picture tokens, longest first so `MMMM` wins over `MM` and `M`. */
const tokens = ["yyyy", "yy", "MMMM", "MMM", "MM", "M", "dddd", "ddd", "dd", "d", "HH", "H", "hh", "h", "mm", "m", "ss", "s", "AM/PM", "am/pm"] as const;
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Compiled pictures by source; documents reuse a handful of pictures. */
const cache = new Map<string, readonly FieldDatePart[] | undefined>();

/**
 * Splits a Word date-time picture (`\@` switch) into fields and literal text: `yyyy年M月d日`, `HH:mm`, `'Week' d`.
 * Single quotes enclose literal text; every other character outside a token is literal.
 * @param picture - Picture text. @returns Parts, or undefined for an empty, oversized or unterminated picture.
 */
export function compileFieldDatePicture(picture: string): readonly FieldDatePart[] | undefined {
  if (cache.has(picture)) return cache.get(picture);
  const parts = scan(picture);
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(picture, parts && Object.freeze(parts));
  return cache.get(picture);
}

/**
 * Renders a moment with a date-time picture in local time; month and weekday names are English, as Word shows them
 * for an English picture.
 * @param picture - Picture text. @param date - Moment. @returns Display text, or undefined for an invalid picture or date.
 */
export function renderFieldDatePicture(picture: string, date: Date): string | undefined {
  const parts = compileFieldDatePicture(picture);
  if (!parts || !(date instanceof Date) || Number.isNaN(date.getTime())) return undefined;
  const hour = date.getHours(), twelve = hour % 12 === 0 ? 12 : hour % 12;
  const pad = (value: number) => String(value).padStart(2, "0");
  return parts.map(part => {
    if (part.kind === "text") return part.value;
    switch (part.value) {
      case "yyyy": return String(date.getFullYear()).padStart(4, "0");
      case "yy": return pad(date.getFullYear() % 100);
      case "MMMM": return months[date.getMonth()]!;
      case "MMM": return months[date.getMonth()]!.slice(0, 3);
      case "MM": return pad(date.getMonth() + 1);
      case "M": return String(date.getMonth() + 1);
      case "dddd": return weekdays[date.getDay()]!;
      case "ddd": return weekdays[date.getDay()]!.slice(0, 3);
      case "dd": return pad(date.getDate());
      case "d": return String(date.getDate());
      case "HH": return pad(hour);
      case "H": return String(hour);
      case "hh": return pad(twelve);
      case "h": return String(twelve);
      case "mm": return pad(date.getMinutes());
      case "m": return String(date.getMinutes());
      case "ss": return pad(date.getSeconds());
      case "s": return String(date.getSeconds());
      case "AM/PM": return hour < 12 ? "AM" : "PM";
      default: return hour < 12 ? "am" : "pm";
    }
  }).join("");
}

/** @param picture - Picture text. @returns Parts, or undefined when invalid. */
function scan(picture: string): FieldDatePart[] | undefined {
  if (typeof picture !== "string" || !picture || picture.length > 256 || /[\u0000-\u001F{}]/u.test(picture)) return undefined;
  const parts: FieldDatePart[] = [];
  /** @param value - Literal text joined to a preceding literal. */
  const text = (value: string) => { const last = parts.at(-1); if (last?.kind === "text") parts[parts.length - 1] = { kind: "text", value: last.value + value }; else parts.push({ kind: "text", value }); };
  let offset = 0;
  while (offset < picture.length) {
    if (picture[offset] === "'") {
      const close = picture.indexOf("'", offset + 1);
      if (close < 0) return undefined;
      text(picture.slice(offset + 1, close));
      offset = close + 1;
      continue;
    }
    const token = tokens.find(item => picture.startsWith(item, offset));
    if (token) { parts.push({ kind: "field", value: token }); offset += token.length; }
    else { text(picture[offset]!); offset += 1; }
  }
  return parts.some(part => part.kind === "field") ? parts : undefined;
}
