/** Dialog 尺寸：四档固定宽高、几乎占满视口的 max，或 auto 按内容决定。 */
export type QuireKitDialogSize = "mini" | "small" | "medium" | "large" | "max" | "auto";

/** Dialog 的自定义宽高；数字按像素处理，字符串原样作为 CSS 长度。 */
export type QuireKitDialogLength = number | string;

/** Dialog Root 使用的语义角色。 */
export type QuireKitDialogRole = "dialog" | "alertdialog";
