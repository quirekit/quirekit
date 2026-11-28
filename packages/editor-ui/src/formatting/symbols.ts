/** One named group of insertable Unicode symbols. */
export interface EditorSymbolGroup {
  /** Stable group identifier. */ readonly id: string;
  /** Group label per product language. */ readonly label: { readonly "zh-CN": string; readonly en: string };
  /** Unicode strings inserted from this group; a paired bracket is one entry. */ readonly symbols: readonly string[];
}

/**
 * Built-in symbol groups shared by the editors' symbol pickers, in display order.
 * Each group fills whole rows of the picker's ten-column grid.
 */
export const editorSymbolGroups: readonly EditorSymbolGroup[] = Object.freeze([
  {
    id: "ordinals",
    label: { "zh-CN": "序号", en: "Numbering" },
    symbols: [..."①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ"]
  },
  {
    id: "marks",
    label: { "zh-CN": "标记", en: "Marks" },
    symbols: [..."✓✔✗✘★☆●○◎◉■□▲△▼▽◆◇◁▷"]
  },
  {
    id: "arrows",
    label: { "zh-CN": "箭头", en: "Arrows" },
    symbols: [..."→←↑↓↔↕⇒⇐⇔⇕↗↘↖↙➜⟶⟵↩↪⇄"]
  },
  {
    id: "math",
    label: { "zh-CN": "数学", en: "Math" },
    symbols: [..."+−×÷±≠≈≡≤≥<>∞√∛∑∏∫∂∆∈∋⊂⊆∩∪∅∀∃∝∠⊥∥∵∴π°′″‰½⅓⅔¼¾¹²³₁₂"]
  },
  {
    id: "units",
    label: { "zh-CN": "单位与符号", en: "Units and signs" },
    symbols: [..."℃℉㎏㎎㎜㎝㎞㎡㎥ℓ¥$€£¢₩₹₽№¤©®™§¶†‡※@&"]
  },
  {
    id: "punctuation",
    label: { "zh-CN": "标点", en: "Punctuation" },
    symbols: [
      ..."，。、；：？！…—·",
      "「」", "『』", "【】", "《》", "〈〉", "〖〗", "〔〕", "（）", "“”", "‘’"
    ]
  }
]);
