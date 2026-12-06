/**
 * Portable display equivalents for bullet glyphs authored in legacy symbol fonts.
 *
 * Symbol and Wingdings encode their glyphs as single-byte codes that Word stores either
 * directly or shifted into the private-use range by `0xF000`. Browsers without these
 * fonts show the codes as missing glyphs, so markers display the Unicode character with
 * the same shape. The table covers the bullet library codes of Word and other producers;
 * see docs/research/word-numbering-symbol-and-picture-bullets.zh-CN.md.
 */
const symbolFontBullets: Readonly<Record<string, ReadonlyMap<number, string>>> = {
  symbol: new Map([
    [0xA7, "♣"],
    [0xA8, "♦"],
    [0xA9, "♥"],
    [0xAA, "♠"],
    [0xAE, "→"],
    [0xB7, "•"],
    [0xDE, "⇒"],
    [0xE0, "◊"]
  ]),
  wingdings: new Map([
    [0x6C, "●"],
    [0x6E, "■"],
    [0x6F, "□"],
    [0x71, "❑"],
    [0x72, "❒"],
    [0x75, "◆"],
    [0x76, "❖"],
    [0x77, "⬥"],
    [0xA1, "○"],
    [0xA7, "▪"],
    [0xA8, "◻"],
    [0xD8, "➢"],
    [0xE8, "➔"],
    [0xF0, "⇨"],
    [0xFB, "✗"],
    [0xFC, "✓"],
    [0xFD, "☒"],
    [0xFE, "☑"]
  ])
};

/**
 * Projects marker text authored in a legacy symbol font to portable Unicode.
 *
 * @param text - Expanded canonical marker text.
 * @param family - Explicit marker font family.
 * @returns Portable marker text, or null when the font or any glyph has no equivalent.
 */
export function projectSymbolFontBulletText(text: string, family: string | undefined): string | null {
  const table = family === undefined
    ? undefined
    : symbolFontBullets[family.trim().replace(/^['"]|['"]$/gu, "").toLowerCase()];
  if (table === undefined || text === "") return null;
  const projected = Array.from(text, (character) => {
    const code = character.codePointAt(0)!;
    return table.get(code >= 0xF000 && code <= 0xF0FF ? code - 0xF000 : code);
  });
  return projected.every((character) => character !== undefined) ? projected.join("") : null;
}
