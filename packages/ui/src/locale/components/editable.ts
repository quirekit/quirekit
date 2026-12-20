/** Editable interface text. */
export interface Messages {
  /** Empty-value hint when the host gives no placeholder. */
  readonly placeholder: string;
  /** Empty-value text when clicking the text does not start editing. */
  readonly empty: string;
  /** Default feedback when the host marks the field invalid without errorText. */
  readonly invalid: string;
  /** Accessible name of the edit action; label names the field. */
  readonly edit: (label: string) => string;
  /** Accessible name of the save action; label names the field. */
  readonly submit: (label: string) => string;
  /** Accessible name of the cancel action; label names the field. */
  readonly cancel: (label: string) => string;
}

/** Simplified Chinese. */
export const zhCN: Messages = {
  placeholder: "点击编辑",
  empty: "未填写",
  invalid: "请检查输入内容",
  edit: label => `编辑${label}`,
  submit: label => `保存${label}`,
  cancel: label => `取消编辑${label}`
};

/**
 * @param label - Field label in sentence case, such as "File name".
 * @returns The label as it reads after a verb, keeping initialisms such as "PDF title".
 */
function midSentence(label: string): string {
  return /^\p{Lu}\p{Ll}/u.test(label) ? label[0]!.toLowerCase() + label.slice(1) : label;
}

/** English. */
export const en: Messages = {
  placeholder: "Click to edit",
  empty: "Not set",
  invalid: "Check this value",
  edit: label => `Edit ${midSentence(label)}`,
  submit: label => `Save ${midSentence(label)}`,
  cancel: label => `Cancel editing ${midSentence(label)}`
};
