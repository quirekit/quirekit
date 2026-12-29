import { createMathJaxRenderer } from "@quirekit/math-mathjax";
import { parseMathLatex, renderMathML } from "@quirekit/math";
import { expect, it } from "vitest";
import { ommlToMathML } from "../mathml/convert";
import { formula } from "../test-support/word";
import { showOmmlRevisions } from ".";

const font = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr>';
const renderer = createMathJaxRenderer();
const deleter = "#D13438", inserter = "#0078D4";

/** @param text - Text. @returns One run. */
const run = (text: string) => `<m:r>${font}<m:t>${text}</m:t></m:r>`;
/** @param tag - Revision tag. @param content - Content. @returns The revision. */
const by = (tag: string, content: string) => `<${tag} w:id="1" w:author="${tag}">${content}</${tag}>`;
/** @param tag - Revision tag. @param text - Text. @returns Word's spelling: one run for each character, the revision inside. */
const inside = (tag: string, text: string) => [...text].map(own => `<m:r>${by(tag, `${font}<m:t>${own}</m:t>`)}</m:r>`).join("");

/** @param xml - Formula content. @returns Markup of the formula with its revisions. */
const markup = (xml: string) => ommlToMathML(showOmmlRevisions(formula(xml), revision => revision.kind === "deletion" ? deleter : inserter)).mathml;

/** One drawn line. */
interface Line {
  /** Color. */
  readonly fill: string;
  /** Left end. */
  readonly x: number;
  /** Top, growing downward from the formula's baseline. */
  readonly y: number;
  /** Width. */
  readonly width: number;
}

/** @param xml - Formula content. @returns Metrics, lines and the paths without their colors. */
async function draw(xml: string) {
  const { svg, width, line } = await renderer.renderMarkup(markup(xml), "x");
  const lines = [...svg.matchAll(/<rect x="([^"]*)" y="([^"]*)" width="([^"]*)" height="[^"]*" fill="([^"]*)" data-math-line=""/gu)]
    .map((match): Line => ({ x: Number(match[1]), y: Number(match[2]), width: Number(match[3]), fill: match[4]! }));
  return { svg, width, line, lines, paths: [...svg.matchAll(/ d="[^"]*"/gu)].map(match => match[0]).filter(path => path !== ' d=""') };
}

it.each([["w:del", deleter], ["w:ins", inserter]])("keeps %s content in place and colored, with a line only through deleted content", async (tag, color) => {
  const plain = await draw(run("a+b+d")), word = await draw(run("a") + inside(tag, "+b") + run("+d"));
  expect(markup(run("a") + by(tag, run("+b")) + run("+d"))).toBe(markup(run("a") + inside(tag, "+b") + run("+d")));
  expect(word.paths).toEqual(plain.paths);
  expect([word.width, word.line]).toEqual([plain.width, plain.line]);
  expect(markup(run("a") + inside(tag, "+b"))).toContain(`mathcolor="${color}"`);
  expect(plain.lines).toEqual([]);
  if (tag === "w:ins") return expect(word.lines).toEqual([]);
  expect(word.lines).toHaveLength(1);
  const [line] = word.lines, start = (await draw(run("a"))).width * 1000, end = (await draw(run("a+b"))).width * 1000;
  expect(line!.fill).toBe(color);
  expect(line!.y).toBeCloseTo(-214 - 24, 6);
  // From the end of `a` to the end of `b`: the space around the first plus sign belongs to it, that around the next does not.
  expect(line!.x).toBeCloseTo(start, -2);
  expect(line!.x + line!.width).toBeCloseTo(end, -2);
});

it("shows the whole line through characters lower than it", async () => {
  const { svg, lines } = await draw(inside("w:del", "."));
  const [, top] = /viewBox="([^"]*)"/u.exec(svg)![1]!.split(" ").map(Number);
  expect(top!).toBeLessThanOrEqual(lines[0]!.y);
});

/** Structures by name: properties of their own, slots with their text, and how many levels inside have a line of their own. */
const structures: readonly (readonly [string, string, readonly (readonly [string, string])[], number])[] = [
  ["f", "", [["num", "1"], ["den", "2"]], 2],
  ["rad", '<m:degHide m:val="1"/>', [["e", "x"]], 1],
  ["sSup", "", [["e", "x"], ["sup", "2"]], 2],
  ["nary", '<m:chr m:val="∑"/><m:limLoc m:val="subSup"/>', [["sub", "i"], ["sup", "n"], ["e", "x"]], 3],
  ["d", "", [["e", "x+y"]], 1]
];

/**
 * Writes a structure.
 * @param structure - Its description.
 * @param content - Writes the text of a slot.
 * @param control - Formatting of the structure itself.
 * @returns Element.
 */
const written = ([name, own, slots]: (typeof structures)[number], content: (text: string) => string, control: string) =>
  `<m:${name}><m:${name}Pr>${own}<m:ctrlPr>${control}</m:ctrlPr></m:${name}Pr>${slots.map(([slot, text]) => `<m:${slot}>${content(text)}</m:${slot}>`).join("")}</m:${name}>`;

it.each(structures)("strikes a deleted %s across and at each level inside", async (...structure) => {
  /** @param middle - Structure. @returns It between text that stays. */
  const around = (middle: string) => run("a+") + middle + run("+d");
  /** @param text - Text. @returns It deleted. */
  const deletedText = (text: string) => inside("w:del", text);
  const inner = structure[3], whole = written(structure, deletedText, by("w:del", font));
  const plain = await draw(around(written(structure, run, font))), deleted = await draw(around(whole));
  expect(deleted.paths).toEqual(plain.paths);
  expect(deleted.width).toBe(plain.width);
  expect(deleted.lines).toHaveLength(inner + 1);
  const outer = deleted.lines.reduce((widest, line) => line.width > widest.width ? line : widest);
  expect(outer.y).toBeCloseTo(-238, 6);
  // The space after the plus sign before it, which stays, is not crossed.
  expect(outer.x).toBeGreaterThan((await draw(run("a+"))).width * 1000 + 100);
  expect((await draw(around(written(structure, text => inside("w:ins", text), by("w:ins", font))))).lines).toEqual([]);
  // The text before it continues the line across it.
  const joined = await draw(run("a") + deletedText("+") + whole);
  expect(joined.lines).toHaveLength(inner + 1);
  expect(Math.max(...joined.lines.map(line => line.width))).toBeGreaterThan(outer.width);
  // Deleted alone, it is crossed while its content stays as it was.
  const alone = await draw(around(written(structure, run, by("w:del", font))));
  expect(alone.paths).toEqual(plain.paths);
  expect(alone.lines).toEqual([outer]);
});

it("shows what one reviewer inserted and another deleted only as deleted", async () => {
  const both = `<m:r>${by("w:ins", by("w:del", `${font}<m:t>b</m:t>`))}</m:r>`;
  expect((await draw(run("a+c") + both)).lines.map(line => line.fill)).toEqual([deleter]);
  expect(markup(run("a+c") + both)).not.toContain(inserter);
});

it("leaves changed formatting without a mark", () => {
  const change = (inner: string) => markup(`${run("a+c")}<m:r><w:rPr><w:color w:val="FF0000"/>${inner}</w:rPr><m:t>b</m:t></m:r>`);
  expect(change('<w:rPrChange w:id="1"><w:rPr/></w:rPrChange>')).toBe(change(""));
});

it.each([
  ["a+b", 0], [String.raw`\sqrt{x}+\left(y\right)`, 0], [String.raw`a+\frac{1}{2}`, 2], [String.raw`x^{2}+\sqrt[3]{y}`, 2],
  [String.raw`\sum_{i}^{n}x`, 2], [String.raw`\overline{x}+\hat{y}`, 0], [String.raw`\begin{matrix}a&b\\c&d\end{matrix}`, 4], [String.raw`\frac{x^{2}}{y}`, 3]
])("strikes the parts of %s off its baseline when it is deleted whole", async (latex, count) => {
  const parsed = parseMathLatex(latex);
  if (!parsed.ok) throw new Error(parsed.diagnostic.message);
  const source = renderMathML(parsed.document, { display: "inline" });
  const plain = await renderer.renderMarkup(source, "x"), struck = await renderer.renderMarkup(source.replace("<math", '<math data-math-struck-parts="true"'), "x");
  expect(struck.svg.match(/fill="currentColor" data-math-line=""/gu) ?? []).toHaveLength(count);
  expect([struck.width, struck.line]).toEqual([plain.width, plain.line]);
});

it("keeps ordinary text that was deleted between the parts of a formula", () => {
  expect(markup(run("a") + by("w:del", "<w:r><w:delText>则</w:delText></w:r>") + run("b"))).toMatch(/<mstyle mathcolor="#D13438" data-math-struck="1 #D13438">.*则/u);
});
