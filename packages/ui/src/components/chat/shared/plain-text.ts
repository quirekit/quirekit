/** 判断工具内容按文字阅读还是按代码保留原行。
 * @param language - 宿主给出的语言标签，省略即为普通文字。
 * @returns 普通文字应自动换行时为 true。
 */
export function isPlainText(language = 'text'): boolean {
  return ['', 'text', 'txt', 'plain', 'plaintext'].includes(language.toLowerCase());
}
