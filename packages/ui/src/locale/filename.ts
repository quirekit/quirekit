/**
 * Recognize short revision suffixes across languages. A filename can use a
 * different language from the interface, so switching packs must not change
 * which part of the original name stays visible.
 */
export const filenameRevision = /(?:[_. -]?v\d{1,4}(?:\.\d{1,3})?|第\d{1,4}版|[（(]\d{1,4}[）)])$/i;
