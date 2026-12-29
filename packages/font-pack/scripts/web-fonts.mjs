import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Each published web subset has equivalent WOFF and WOFF2 assets. Reference only
 * WOFF2 so bundlers do not copy both encodings of every Chinese font weight.
 * @param root - Directory containing the installed font packages.
 * @param id - Fontsource family identifier.
 * @returns Our stylesheet, preserving the declared subset ordering.
 */
export function webFontStyles(root, id) {
  const name = "@fontsource/" + id;
  const read = file => JSON.parse(readFileSync(resolve(root, name, file), "utf8"));
  const { family, weights } = read("metadata.json");
  const subsets = Object.entries(read("unicode.json"));
  return weights.flatMap(weight => subsets.map(([key, range]) => {
    const subset = key.replace(/^\[(\d+)\]$/u, "$1");
    const file = name + "/files/" + id + "-" + subset + "-" + weight + "-normal.woff2";
    return `@font-face {
  font-family: '${family}';
  font-style: normal;
  font-display: swap;
  font-weight: ${weight};
  src: url(${file}) format('woff2');
  unicode-range: ${range};
}\n`;
  })).join("");
}
