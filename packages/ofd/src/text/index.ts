export {
  createOFDTextCode,
  measureOFDText
} from "./layout";
export { mergeOFDFontFaces } from "./fonts";
export { normalizeOFDFont } from "./font-normalize";
export { buildOFDArchiveFontSubset, standaloneOFDFontFace, subsetOFDFont, subsetOFDArchiveFont, subsetOFDArchiveTrueType } from "./font-subset";
export { resolveOFDDrawTextOptions } from "./options";
export { ofdSyntheticItalicSlant } from "./emphasis";
export type { OFDFontInput } from "./font-normalize";
export type { OFDArchiveFontSubset, OFDFontSubsetOptions } from "./font-subset";
export type { OFDTextCodeLayoutOptions, OFDTextMeasurement, OFDTextMeasureOptions } from "./types";
