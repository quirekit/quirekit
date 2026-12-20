/**
 * Format values in the DrawingML start range and subsequent paragraphs.
 * @param value - Ordinal, starting at one.
 * @param traditional - Use the traditional ten-thousand unit.
 * @returns Chinese number with internal zeros collapsed and no leading one in 10–19.
 */
function chinese(value: number, traditional: boolean): string {
  if (value > 99999999) return String(value);
  const high = Math.floor(value / 10000);
  const low = value % 10000;
  const prefix = high ? chinese(high, traditional) + (traditional ? '萬' : '万') : '';
  if (high && !low) return prefix;
  const digits = String(low);
  let result = prefix;
  let zero = high > 0 && low < 1000;
  for (const [index, char] of [...digits].entries()) {
    const place = digits.length - index - 1;
    if (char === '0') {
      zero = true;
      continue;
    }
    if (zero) result += '零';
    if (result || place !== 1 || char !== '1') result += '零一二三四五六七八九'[Number(char)];
    result += ['', '十', '百', '千'][place];
    zero = false;
  }
  return result;
}

/**
 * Use Unicode characters so labels survive outside Wingdings fonts.
 * @param scheme - DrawingML number scheme.
 * @param n - Positive ordinal in the list.
 * @returns The marker, or undefined for other scripts.
 */
export function eastAsianNumber(scheme: string, n: number): string | undefined {
  switch (scheme) {
    case 'ea1ChsPeriod':
    case 'ea1ChsPlain':
    case 'ea1ChtPeriod':
    case 'ea1ChtPlain':
      return chinese(n, scheme.startsWith('ea1Cht')) + (scheme.endsWith('Period') ? '.' : '');
    case 'arabicDbPlain':
    case 'arabicDbPeriod':
      return String(n).replace(/\d/g, d => String.fromCodePoint(0xff10 + Number(d))) +
        (scheme === 'arabicDbPeriod' ? '．' : '');
    case 'circleNumWdBlackPlain':
      if (n <= 20) return String.fromCodePoint((n <= 10 ? 0x2775 : 0x24e0) + n);
      break;
    case 'circleNumDbPlain':
    case 'circleNumWdWhitePlain':
      if (n <= 50) return String.fromCodePoint((n <= 20 ? 0x245f : n <= 35 ? 0x323c : 0x328d) + n);
      break;
    default:
      return undefined;
  }
  return '(' + n + ')';
}
