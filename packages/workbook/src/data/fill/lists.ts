/** A literal label may appear in more than one built-in list. */
interface FillListPosition {
  /** Exact spelling and case of the entries in this list. */
  readonly list: readonly string[];
  /** Zero-based position of the label in the list. */
  readonly index: number;
}

/** @param names - English names in title case and calendar order.
 * @returns Full and abbreviated lists for each supported capitalization. */
function englishLists(names: string): readonly (readonly string[])[] {
  const full = names.split(" ");
  return [full, full.map(name => name.toLowerCase()), full.map(name => name.toUpperCase())]
    .flatMap(list => [list, list.map(name => name.slice(0, 3))]);
}

/** @returns A lookup in preferred list order so unambiguous samples can resolve shared labels. */
function indexFillLists(): ReadonlyMap<string, readonly FillListPosition[]> {
  const weekdays = [..."一二三四五六日"];
  const middleMonths = "二月 三月 四月 五月 六月 七月 八月 九月 十月 十一月".split(" ");
  const lists = [
    ...englishLists("Monday Tuesday Wednesday Thursday Friday Saturday Sunday"),
    ...englishLists("January February March April May June July August September October November December"),
    weekdays.map(day => "星期" + day),
    weekdays,
    ["正月", ...middleMonths, "腊月"],
    ["一月", ...middleMonths, "十二月"],
    [..."甲乙丙丁戊己庚辛壬癸"],
    [..."子丑寅卯辰巳午未申酉戌亥"]
  ];
  const terms = new Map<string, FillListPosition[]>();
  for (const list of lists) {
    for (const [index, label] of list.entries()) {
      const entry = { list, index };
      const matches = terms.get(label);
      if (matches) matches.push(entry);
      else terms.set(label, [entry]);
    }
  }
  return terms;
}

const fillLists = indexFillLists();

/** @param index - Unwrapped position, including negative offsets. @param length - Nonempty list size.
 * @returns An index in the list. */
function wrappedIndex(index: number, length: number): number { return (index % length + length) % length; }

/** @param values - Authored, plain text samples in coordinate order.
 * @returns A cyclic label generator when at least one built-in label can advance. */
export function workbookFillListSeries(values: readonly string[]): ((position: number) => string) | undefined {
  const matches = values.map(value => fillLists.get(value));
  if (!matches.some(Boolean)) return;

  // Use the first list that explains the spelling and casing of every sample.
  const common = matches[0]?.find(entry => matches.every(terms => terms?.some(term => term.list === entry.list)));
  if (common) {
    const { list, index } = common;
    const positions = matches.map(terms => terms!.find(term => term.list === list)!.index);
    const step = positions.length > 1 ? positions[1]! - index : 1;
    /** @param position - Offset along the fill. @returns The expected cyclic index. */
    const expected = (position: number) => wrappedIndex(index + position * step, list.length);
    if (!positions.every((sample, position) => sample === expected(position))) return;
    return position => list[expected(position)]!;
  }

  // Mixed text uses repeating slots. Each recognized label advances once per repeated group.
  return position => {
    const slot = wrappedIndex(position, values.length);
    const term = matches[slot]?.[0];
    return term ? term.list[wrappedIndex(term.index + Math.floor(position / values.length), term.list.length)]! : values[slot]!;
  };
}
