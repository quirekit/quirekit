/** Interface languages used by the QuireKit editor workspaces. */
export type EditorWorkspaceLocale = "zh-CN" | "en";

/**
 * Localizes authored interface copy and fills its numbered placeholders.
 * A message may begin with a context and U+0004 (`"缩略图\u0004页面"`) when one Chinese text translates differently by place.
 */
export type EditorWorkspaceTranslate = (message: string, ...values: (string | number | undefined)[]) => string;
