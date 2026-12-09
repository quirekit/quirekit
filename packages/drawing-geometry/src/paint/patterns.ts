/**
 * DrawingML preset patterns as 8×8 tiles: sixteen hex digits, two per row from the top,
 * with the high bit of each row as its leftmost cell. Set bits take the foreground color.
 */
const drawingPatternTiles: Readonly<Record<string, string>> = {
  cross: "ff888888ff888888",
  dashDnDiag: "0000884422110000",
  dashHorz: "f00000000f000000",
  dashUpDiag: "0000112244880000",
  dashVert: "8080808008080808",
  diagBrick: "0102040818244281",
  diagCross: "8244281028448201",
  divot: "0010081000800180",
  dkDnDiag: "cc663399cc663399",
  dkHorz: "ffff0000ffff0000",
  dkUpDiag: "3366cc993366cc99",
  dkVert: "cccccccccccccccc",
  dnDiag: "8844221188442211",
  dotDmnd: "8000220008002200",
  dotGrid: "aa00800080008000",
  horz: "ff000000ff000000",
  horzBrick: "ff808080ff080808",
  lgCheck: "f0f0f0f00f0f0f0f",
  lgConfetti: "b130031bd8c00c8d",
  lgGrid: "ff80808080808080",
  ltDnDiag: "8844221188442211",
  ltHorz: "ff000000ff000000",
  ltUpDiag: "1122448811224488",
  ltVert: "8888888888888888",
  narHorz: "ff00ff00ff00ff00",
  narVert: "5555555555555555",
  openDmnd: "8244281028448201",
  pct10: "8000080080000800",
  pct20: "8800220088002200",
  pct25: "8822882288228822",
  pct30: "aa44aa11aa44aa11",
  pct40: "aa55aa51aa55aa15",
  pct5: "8000000008000000",
  pct50: "aa55aa55aa55aa55",
  pct60: "ee55bb55ee55bb55",
  pct70: "77dd77dd77dd77dd",
  pct75: "77ffddff77ffddff",
  pct80: "effffeffeffffeff",
  pct90: "fffffff7ffffff7f",
  plaid: "aa55aa55f0f0f0f0",
  shingle: "038448300c020101",
  smCheck: "9966669999666699",
  smConfetti: "8008400210012004",
  smGrid: "ff888888ff888888",
  solidDmnd: "10387cfe7c381000",
  sphere: "77898f8f7798f8f8",
  trellis: "ff66ff99ff66ff99",
  upDiag: "3366cc993366cc99",
  vert: "8888888888888888",
  wave: "001825c0001825c0",
  wdDnDiag: "c1e070381c0e0783",
  wdUpDiag: "83070e1c3870e0c1",
  weave: "8854224488142251",
  zigZag: "8142241881422418",
};

/** DrawingML pattern preset names in catalog order. */
export const drawingPatternPresets: readonly string[] = Object.keys(drawingPatternTiles);

/**
 * @param preset - DrawingML pattern preset name.
 * @returns Eight tile rows, or undefined for an unknown preset.
 */
export function readDrawingPatternRows(preset: string): readonly number[] | undefined {
  const tile = Object.hasOwn(drawingPatternTiles, preset) ? drawingPatternTiles[preset] : undefined;
  return tile?.match(/../g)!.map(row => Number.parseInt(row, 16));
}
