import type { OFDTextCode } from "../model/types";

/**
 * Whether a TextCode's glyphs advance by their own widths. GB/T 33190-2016 table 46 reads a missing DeltaX as no
 * offset, which vertical monospace text relies on together with DeltaY; producers that write neither expect each glyph
 * to follow the previous one, as other readers draw them. Only a code with several characters and no displacement
 * queue at all advances naturally.
 * @param code - TextCode.
 * @returns Whether readers advance by glyph widths along the line.
 */
export function ofdTextCodeAdvancesNaturally(code: OFDTextCode): boolean {
  return code.deltaX === undefined && code.deltaY === undefined && Array.from(code.text).length > 1;
}
