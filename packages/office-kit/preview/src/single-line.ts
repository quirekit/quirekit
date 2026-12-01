// Single line spacing of a font as Office lays it out, as a multiple of the
// font size: OS/2 usWinAscent + usWinDescent, plus the part of hhea lineGap
// beyond them, over unitsPerEm (the GDI line height), read from Office and
// system fonts. Percentage and multiple spacing multiply it. Fonts not listed
// take 1.2.
//
// QuireKit addition to the maintained Office Kit source; see UPSTREAM.json.

const SINGLE_LINE_FACTORS: ReadonlyMap<string, number> = new Map([
  ['calibri', 1.2207],
  ['calibri light', 1.2207],
  ['cambria', 1.1724],
  ['aptos', 1.2847],
  ['arial', 1.1499],
  ['arial narrow', 1.1475],
  ['times new roman', 1.1499],
  ['georgia', 1.1362],
  ['verdana', 1.2153],
  ['tahoma', 1.207],
  ['trebuchet ms', 1.1611],
  ['impact', 1.2197],
  ['courier new', 1.1328],
  ['comic sans ms', 1.3936],
  ['century gothic', 1.2261],
  ['candara', 1.2207],
  ['consolas', 1.1709],
  ['constantia', 1.2207],
  ['corbel', 1.2207],
  ['franklin gothic book', 1.1338],
  ['tw cen mt', 1.0889],
  ['garamond', 1.125],
  ['gill sans mt', 1.1597],
  ['book antiqua', 1.2056],
  ['century', 1.2021],
  ['bookman old style', 1.1738],
  ['palatino linotype', 1.3491],
  ['rockwell', 1.1743],
  ['perpetua', 1.146],
  ['lucida sans unicode', 1.5366],
  ['segoe ui symbol', 1.3301],
  ['symbol', 1.2251],
  ['wingdings', 1.1099],
  ['arial unicode ms', 1.3398],
  ['helvetica', 1.1753],
  ['helvetica neue', 1.193],
  ['lucida grande', 1.1777],
  ['gill sans', 1.1484],
  ['futura', 1.3281],
  ['avenir', 1.366],
  ['avenir next', 1.366],
  ['menlo', 1.1641],
  ['optima', 1.212],
  ['didot', 1.264],
  ['microsoft yahei', 1.3198],
  ['微软雅黑', 1.3198],
  ['microsoft yahei ui', 1.27],
  ['microsoft yahei light', 1.3301],
  ['微软雅黑 light', 1.3301],
  ['dengxian', 1.042],
  ['等线', 1.042],
  ['dengxian light', 1.042],
  ['等线 light', 1.042],
  ['simsun', 1.1406],
  ['宋体', 1.1406],
  ['nsimsun', 1.1406],
  ['新宋体', 1.1406],
  ['simhei', 1.1406],
  ['黑体', 1.1406],
  ['kaiti', 1.1406],
  ['楷体', 1.1406],
  ['fangsong', 1.1406],
  ['仿宋', 1.1406],
  ['仿宋_gb2312', 1.1406],
  ['楷体_gb2312', 1.1406],
  ['fangsong_gb2312', 1.1406],
  ['kaiti_gb2312', 1.1406],
  ['方正小标宋简体', 1.1719],
  ['方正仿宋_gbk', 1.1133],
  ['stzhongsong', 1.325],
  ['华文中宋', 1.325],
  ['pingfang sc', 1.4],
  ['苹方-简', 1.4],
  ['hiragino sans gb', 1.5],
  ['songti sc', 1.4],
  ['heiti sc', 1.03],
  ['mingliu', 1.1992],
  ['pmingliu', 1.1992],
  ['細明體', 1.1992],
  ['新細明體', 1.1992],
  ['dfkai-sb', 1.1992],
  ['標楷體', 1.1992],
  ['microsoft jhenghei', 1.3301],
  ['微軟正黑體', 1.3301],
  ['meiryo', 1.5],
  ['meiryo ui', 1.27],
  ['yu gothic', 1.6021],
  ['ms mincho', 1.0],
  ['ms pmincho', 1.0],
  ['ms gothic', 1.0],
  ['ms pgothic', 1.0],
  ['malgun gothic', 1.3301],
  ['apple sd gothic neo', 1.2],
  ['hiragino kaku gothic pron', 1.5],
  ['hiragino mincho pron', 1.5],
  ['monotype corsiva', 1.1221],
  ['segoe print', 1.7651],
  ['segoe script', 1.606],
  ['lucida handwriting', 1.3794],
  ['brush script mt', 1.2266],
  ['papyrus', 1.543],
  ['haettenschweiler', 1.067],
  ['arial black', 1.4102],
  ['goudy old style', 1.2002],
  ['lucida bright', 1.1777],
  ['lucida calligraphy', 1.3613],
  ['lucida console', 1.0],
  ['lucida sans', 1.1777],
  ['cooper black', 1.147],
  ['gill sans ultra bold', 1.2461],
  ['harrington', 1.1758],
  ['baskerville old face', 1.1406],
  ['copperplate gothic bold', 1.1128],
  ['footlight mt light', 1.0557],
  ['gloucester mt extra condensed', 1.1631],
  ['microsoft sans serif', 1.1318],
  ['ms reference sans serif', 1.2153],
  ['aptos narrow', 1.2847],
  ['franklin gothic medium', 1.1338],
  ['franklin gothic demi', 1.1338],
  ['gill sans mt condensed', 1.2041],
  ['rockwell condensed', 1.1758],
  ['tw cen mt condensed', 1.0684],
  ['century schoolbook', 1.2021],
  ['wingdings 2', 1.0542],
  ['wingdings 3', 1.1387],
  ['webdings', 1.0],
]);

export const DEFAULT_SINGLE_LINE = 1.2;

// Bundled substitutes lay out with the metrics of the fonts they stand in for.
const LINE_FONT_SOURCES: Readonly<Record<string, string>> = {
  carlito: 'calibri',
  caladea: 'cambria',
  'liberation sans': 'arial',
  'liberation serif': 'times new roman',
  'liberation mono': 'courier new',
};

const lineFontKey = (family: string): string => {
  const first = String(family)
    .split(',')[0]!
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .toLowerCase();
  return LINE_FONT_SOURCES[first] ?? first;
};

/**
 * Single line height of the tallest of `families`, as a multiple of the font
 * size. Theme references (`+mj-lt` …) and empty slots are skipped; with no
 * usable family the default applies.
 */
export const singleLineFactor = (
  families: readonly (string | null | undefined)[] | undefined,
): number => {
  let factor = 0;
  for (const family of families ?? []) {
    if (family && !family.startsWith('+')) {
      factor = Math.max(factor, SINGLE_LINE_FACTORS.get(lineFontKey(family)) ?? DEFAULT_SINGLE_LINE);
    }
  }
  return factor || DEFAULT_SINGLE_LINE;
};
