/** How a sort key is read from text, as Word's Sort dialog "Type". */
export type TextSortKeyType = "text" | "number" | "date";

/** Sort direction. */
export type TextSortOrder = "ascending" | "descending";

/** A parsed key value; null when the text holds no value of the key type. */
export type TextSortValue = string | number | null;
