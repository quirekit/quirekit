import { formatWorkbookColumn, parseWorkbookRange, type WorkbookAddress } from "@quirekit/workbook";
import { validate as validateUuid } from "uuid";
import { relationshipNs } from "../opc/xml";

/** Namespace for native threads and people. */
export const threadedCommentsNs = "http://schemas.microsoft.com/office/spreadsheetml/2018/threadedcomments";
/** Standard VML shape namespace. */
export const vmlNs = "urn:schemas-microsoft-com:vml";
/** Namespace for the Excel-specific VML client data. */
export const vmlExcelNs = "urn:schemas-microsoft-com:office:excel";
/** Namespace for VML office layout metadata. */
export const vmlOfficeNs = "urn:schemas-microsoft-com:office:office";
const microsoftRelationships = "http://schemas.microsoft.com/office/2017/10/relationships/";

/** Relationships that identify native comment parts. */
export const commentRoles = {
  people: microsoftRelationships + "person", thread: microsoftRelationships + "threadedComment",
  legacy: relationshipNs + "/comments", drawing: relationshipNs + "/vmlDrawing"
};
/** Expected media types when reading and writing these parts. */
export const commentContentTypes = {
  people: "application/vnd.ms-excel.person+xml", thread: "application/vnd.ms-excel.threadedcomments+xml",
  legacy: "application/vnd.openxmlformats-officedocument.spreadsheetml.comments+xml",
  drawing: "application/vnd.openxmlformats-officedocument.vmlDrawing"
};

/** @param text - Value from a native identifier. @returns A canonical UUID, when present and valid. */
export function commentUuid(text: string | null | undefined): string | undefined {
  if (!text) return undefined;
  const value = text.startsWith("{") && text.endsWith("}") ? text.slice(1, -1) : text;
  return validateUuid(value) ? value.toLowerCase() : undefined;
}

/** @param id - Workbook UUID. @returns Native Excel GUID spelling. */
export function commentGuid(id: string): string { return "{" + id.toUpperCase() + "}"; }

/** @param cell - Comment anchor. @returns Native cell reference. */
export function commentReference({ row, column }: WorkbookAddress): string {
  return formatWorkbookColumn(column) + (row + 1);
}

/** @param sheetId - Current sheet identity. @param ref - Native single-cell reference. @returns Workbook anchor. */
export function commentAddress(sheetId: string, ref: string): WorkbookAddress {
  if (!/^[A-Z]+[1-9][0-9]*$/iu.test(ref)) throw invalidXlsxComment();
  const range = parseWorkbookRange(sheetId, ref);
  return { sheetId, row: range.startRow, column: range.startColumn };
}

/** @returns Unsupported or inconsistent comment data. */
export function invalidXlsxComment(): Error { return new Error("存在无法安全写回的单元格评论或旧式批注。"); }
