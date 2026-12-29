import { expect, it } from "vitest";
import { formula, sampleFormulas } from "../test-support/word";
import type { OmmlElement } from "../types";
import { decodeOmml } from "../update";
import { serializeOmml } from "../xml/serialize";
import { listOmmlRevisions, mentionsOmmlRevision, normalizeOmmlRevisions, settleOmmlRevisions, type FormulaRevisionDecision } from ".";

const font = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/></w:rPr>';

/** @param text - Text. @returns One run. */
const run = (text: string) => `<m:r>${font}<m:t>${text}</m:t></m:r>`;
/** @param top - Numerator. @param bottom - Denominator. @returns A fraction. */
const fraction = (top: string, bottom: string) => `<m:f><m:fPr/><m:num>${top}</m:num><m:den>${bottom}</m:den></m:f>`;
/** @param tag - Revision tag. @param id - Number. @param content - Content. @param author - Author. @returns The revision. */
const by = (tag: string, id: number, content: string, author = "A") => `<${tag} w:id="${id}" w:author="${author}">${content}</${tag}>`;
/** @param element - Formula. @returns XML without namespaces. */
const xml = (element: OmmlElement | null) => element === null ? "" : serializeOmml(element, { namespaces: false });

/** @param element - Formula or null. @returns LaTeX, or `-` when nothing is left. */
function latex(element: OmmlElement | null): string {
  const decoded = element === null ? null : decodeOmml(element);
  return decoded === null ? "-" : decoded.ok ? decoded.latex : "?";
}

/** @param element - Formula. @returns `kind id LaTeX` of each change, with the insertion deleted content came in with. */
function listed(element: OmmlElement): string[] {
  return listOmmlRevisions(element).map(({ revision, insertion, latex: text }) => (
    `${revision.kind} ${revision.id}${insertion === null ? "" : ` in ${insertion.id}`} ${text}`
  ));
}

/** @returns Accepts everything. */
const accept: FormulaRevisionDecision = () => true;
/** @returns Rejects everything. */
const reject: FormulaRevisionDecision = () => false;

it("leaves a formula without revisions alone", () => {
  const own = formula(run("a") + fraction(run("1"), run("2")));
  expect(normalizeOmmlRevisions(own)).toEqual(own);
  expect(listed(own)).toEqual([]);
  expect(mentionsOmmlRevision(JSON.stringify(own))).toBe(false);
});

it("moves revisions around runs and structures into them, as Word writes them", () => {
  const own = formula(run("a") + by("w:ins", 1, fraction(run("1"), run("2"))));
  const inside = (text: string) => `<m:r>${by("w:ins", 1, `${font}<m:t>${text}</m:t>`)}</m:r>`;
  const normal = normalizeOmmlRevisions(own);
  expect(xml(normal)).toBe(
    `<m:oMath>${run("a")}<m:f><m:fPr><m:ctrlPr>${by("w:ins", 1, font)}</m:ctrlPr></m:fPr><m:num>${inside("1")}</m:num><m:den>${inside("2")}</m:den></m:f></m:oMath>`
  );
  expect(normalizeOmmlRevisions(normal)).toEqual(normal);
  expect(listed(own)).toEqual(["insertion 1 \\frac{1}{2}"]);
  expect(latex(settleOmmlRevisions(own, accept))).toBe("a\\frac{1}{2}");
  expect(latex(settleOmmlRevisions(own, reject))).toBe("a");
});

it("reads a move within a formula as a deletion and an insertion", () => {
  const own = formula([
    run("a"), '<w:moveFromRangeStart w:id="1" w:name="m"/>', by("w:moveFrom", 2, run("+b")), '<w:moveFromRangeEnd w:id="1"/>',
    run("+c"), '<w:moveToRangeStart w:id="3" w:name="m"/>', by("w:moveTo", 4, run("+b")), '<w:moveToRangeEnd w:id="3"/>'
  ].join(""));
  expect(xml(normalizeOmmlRevisions(own))).not.toContain("move");
  expect(listed(own)).toEqual(["deletion 2 +b", "insertion 4 +b"]);
  expect(latex(settleOmmlRevisions(own, accept))).toBe("a+c+b");
  expect(latex(settleOmmlRevisions(own, reject))).toBe("a+b+c");
});

it("decides text inserted and then deleted on either layer", () => {
  const own = formula(`${run("a")}<m:r>${by("w:ins", 2, by("w:del", 1, `${font}<m:t>+b</m:t>`, "B"))}</m:r>${run("+c")}`);
  expect(listed(own)).toEqual(["deletion 1 in 2 +b"]);
  const [change] = listOmmlRevisions(own);
  const only = (key: string, accepted: boolean) => {
    const left = settleOmmlRevisions(own, item => item === key ? accepted : undefined)!;
    return [listed(left), latex(left)];
  };
  expect(only(change!.revision.key, false)).toEqual([["insertion 2 +b"], "a+b+c"]);
  expect(only(change!.revision.key, true)).toEqual([[], "a+c"]);
  expect(only(change!.insertion!.key, true)).toEqual([["deletion 1 +b"], "a+c"]);
  expect(only(change!.insertion!.key, false)).toEqual([[], "a+c"]);
});

it("keeps what others left in a structure that goes", () => {
  const own = formula(`<m:f><m:fPr><m:ctrlPr>${by("w:del", 3, font)}</m:ctrlPr></m:fPr><m:num>${run("x")}</m:num><m:den>${by("w:del", 4, run("2"))}</m:den></m:f>`);
  expect(listed(own)).toEqual(["deletion 3 \\frac{}{}", "deletion 4 2"]);
  expect(latex(settleOmmlRevisions(own, accept))).toBe("x");
  expect(latex(settleOmmlRevisions(own, reject))).toBe("\\frac{x}{2}");
});

it("keeps a structure whose symbols carry no revision, as Word does", () => {
  const own = formula(run("a") + fraction(by("w:ins", 1, run("1")), by("w:ins", 2, run("2"))));
  expect(latex(settleOmmlRevisions(own, reject))).toBe("a\\frac{}{}");
});

it("leaves nothing of a formula inserted whole", () => {
  const own = formula(`<m:oMathPara><m:oMathParaPr/>${by("w:ins", 1, `<m:oMath>${run("x")}</m:oMath>`)}</m:oMathPara>`);
  expect(listed(own)).toEqual(["insertion 1 x"]);
  expect(settleOmmlRevisions(own, reject)).toBeNull();
  expect(latex(settleOmmlRevisions(own, accept))).toBe("x");
});

it("keeps changed formatting or puts it back", () => {
  const red = '<w:rPr><w:color w:val="FF0000"/><w:rPrChange w:id="1" w:author="A"><w:rPr><w:b/></w:rPr></w:rPrChange></w:rPr>';
  const own = formula(`<m:r>${red}<m:t>x</m:t></m:r><m:f><m:fPr><m:ctrlPr>${red}</m:ctrlPr></m:fPr><m:num/><m:den/></m:f>`);
  expect(listed(own)).toEqual(["format 1 "]);
  const accepted = xml(settleOmmlRevisions(own, accept)), rejected = xml(settleOmmlRevisions(own, reject));
  expect(accepted).not.toContain("rPrChange");
  expect(accepted.split("<w:color").length).toBe(3);
  expect(rejected).not.toContain("w:color");
  expect(rejected.split("<w:rPr><w:b/></w:rPr>").length).toBe(3);
});

it("splits a run revised in part and keeps plain text inside its revision", () => {
  const own = formula(`<m:r><m:rPr><m:sty/></m:rPr>${font}<m:t>a</m:t>${by("w:del", 1, "<m:t>b</m:t>")}</m:r>${by("w:moveFrom", 2, "<w:r><w:t>c</w:t></w:r>")}`);
  const normal = xml(normalizeOmmlRevisions(own));
  expect(normal.split("<m:sty/>").length).toBe(3);
  expect(normal).toContain("<w:r><w:delText>c</w:delText></w:r></w:del>");
  const kept = xml(settleOmmlRevisions(own, reject));
  expect(kept).toContain("<m:t>b</m:t>");
  expect(kept).toContain("<w:t>c</w:t>");
});

it("lists and settles every revised formula Word wrote", () => {
  for (const own of sampleFormulas("w3-revisions.xml").filter(item => mentionsOmmlRevision(JSON.stringify(item)))) {
    expect(normalizeOmmlRevisions(own)).toEqual(own);
    expect(listed(own).length).toBeGreaterThan(0);
    for (const decide of [accept, reject]) {
      const settled = settleOmmlRevisions(own, decide);
      expect(settled === null || !mentionsOmmlRevision(JSON.stringify(settled))).toBe(true);
    }
  }
});

it("tells the changes a formula starts and ends with", () => {
  const own = formula(by("w:ins", 1, run("x")) + run("=") + by("w:ins", 2, run("y"), "B"));
  expect(listOmmlRevisions(own).map(change => [change.first, change.last])).toEqual([[true, false], [false, true]]);
  const within = formula(`${run("x")}<m:f><m:num>${run("1")}</m:num><m:den>${by("w:ins", 1, run("2"))}</m:den></m:f>`);
  expect(listOmmlRevisions(within).map(change => change.last)).toEqual([false]);
});
