/**
 * 从中英文名称中提取最多两个可识别字符。
 *
 * @param name - 完整名称。
 * @returns 适合 Avatar fallback 的短文本。
 */
export function avatarFallback(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0) return "?";
  const words = trimmed.split(/\s+/u);
  if (words.length > 1) {
    return words.slice(0, 2).map((word) => Array.from(word)[0]).join("").toUpperCase();
  }
  const characters = Array.from(trimmed);
  // 中日韩姓名取末两字；拉丁账号名（如 HQLegal-03）取首字母，避免显示成编号尾巴。
  if (!/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(trimmed)) {
    return (characters.find((character) => /\p{L}|\p{N}/u.test(character)) ?? characters[0]!).toUpperCase();
  }
  return characters.slice(Math.max(0, characters.length - 2)).join("").toUpperCase();
}
