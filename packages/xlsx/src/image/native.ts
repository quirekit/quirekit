import { relationshipNs } from "../opc/xml";

/** Namespaces used for native spreadsheet rich values. */
export const xlsxRichValueNs = "http://schemas.microsoft.com/office/spreadsheetml/2017/richdata";
export const xlsxRichValueTypeNs = "http://schemas.microsoft.com/office/spreadsheetml/2017/richdata2";
export const xlsxRichValueRelationNs = "http://schemas.microsoft.com/office/spreadsheetml/2022/richvaluerel";

const richRole = "http://schemas.microsoft.com/office/2017/06/relationships/";

/** Relationship roles owned by the standalone image graph. */
export const xlsxImageRoles = {
  metadata: relationshipNs + "/sheetMetadata",
  relations: "http://schemas.microsoft.com/office/2022/10/relationships/richValueRel",
  values: richRole + "rdRichValue",
  structures: richRole + "rdRichValueStructure",
  types: richRole + "rdRichValueTypes"
} as const;

/** Metadata type and extension identifying an indexed rich value. */
export const xlsxImageMetadataName = "XLRICHVALUE";
export const xlsxImageMetadataExtension = "{3e2802c4-a4d2-4d8b-9148-e3be6c30e623}";
