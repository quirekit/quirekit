export {
  createOFDTextCode,
  measureOFDText
} from "./layout";
export {
  mergeOFDFontFaces,
  normalizeOFDFont
} from "./font-normalize";
export { subsetOFDFont, subsetOFDArchiveTrueType } from "./font-subset";
export { resolveOFDDrawTextOptions } from "./options";
export { ofdSyntheticItalicSlant } from "./emphasis";
export type { OFDFontInput } from "./font-normalize";
export type { OFDFontSubsetOptions } from "./font-subset";
export type { OFDTextCodeLayoutOptions, OFDTextMeasurement, OFDTextMeasureOptions } from "./types";
