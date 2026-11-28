import type { OFDBox } from "../../model";

/** A recognized word or line positioned on the physical scan. */
export interface OFDMedicalTextRegion {
  /** Unicode text confirmed for this region. */ readonly text: string;
  /** Rectangle in top-left page coordinates, in millimetres. */ readonly boundary: OFDBox;
}

/** One source scan and the searchable text explicitly associated with that image. */
export interface OFDMedicalScanPage {
  /** Physical sheet width in millimetres. */ readonly width: number;
  /** Physical sheet height in millimetres. */ readonly height: number;
  /** Full, already oriented scan in an embedded supported image format. */ readonly image: Uint8Array;
  /** Reading-order text regions from extraction or checked OCR. */ readonly regions: readonly OFDMedicalTextRegion[];
  /** Set explicitly when review confirmed that this page has no searchable text. */ readonly noText?: boolean;
}
