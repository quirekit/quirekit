import type { Static } from "typebox";
import type { workbookPasteSchema } from "./schema";

/** Cell and format payload for the workbook's paste command. */
export type WorkbookPasteOptions = Static<typeof workbookPasteSchema>;
