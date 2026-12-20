import { expect, it } from "vitest";
import { TreeFragment, type Tree } from "@lezer/common";
import { GFM, parser, Subscript, Superscript } from "@quirekit/lezer-markdown";
import { abbreviationSyntax } from "../abbreviations/syntax";
import { containerSyntax } from "../containers/syntax";
import { definitionSyntax } from "../definitions/syntax";
import { footnoteSyntax } from "../footnotes/syntax";
import { frontmatterSyntax } from "../frontmatter/syntax";
import { mathSyntax } from "../math/syntax";

const grammar = parser.configure([GFM, Subscript, Superscript, frontmatterSyntax, mathSyntax, definitionSyntax, abbreviationSyntax, containerSyntax(["warning"]), footnoteSyntax]);
const lines = ["paragraph", "| a | b |", "| - | - |", "> quote", "> : quoted", "- item", "    body", "```", "---", "---", "title: x", "$$", "::: warning", ":::", "Term", ": description",
  "[^a]: note", "*[HTML]: text", "[a]: /b", "# head", "1. one", "", "", "", ""];
const insertions = ["x", "\n", "\n\n", "|", "-", ">", " ", "    ", ": ", "$", ":", "", "", "", ""];

/** @param tree - Parsed document. @returns Every named node with its range; balancing groups are left out. */
function outline(tree: Tree): string {
  const result: string[] = [];
  tree.iterate({ enter(node) { result.push(`${node.name}:${node.from}-${node.to}`); } });
  return result.join(" ");
}

it("parses the same tree incrementally and from scratch after random edits", () => {
  let seed = 41;
  /** @param limit - Exclusive bound. @returns The next number of a fixed sequence. */
  const random = (limit: number): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % limit; };
  for (let round = 0; round < 300; round++) {
    let doc = Array.from({ length: 30 }, () => lines[random(lines.length)]).join("\n");
    let fragments = TreeFragment.addTree(grammar.parse(doc));
    for (let step = 0; step < 12; step++) {
      // Large deletions at the start bring later lines to the beginning of the document.
      const before = doc, from = step % 6 === 5 ? 0 : random(doc.length + 1), to = Math.min(doc.length, from + random(step % 6 === 5 ? 60 : 4)), insert = insertions[random(insertions.length)]!;
      doc = doc.slice(0, from) + insert + doc.slice(to);
      fragments = TreeFragment.applyChanges(fragments, [{ fromA: from, toA: to, fromB: from, toB: from + insert.length }], step % 2 ? 0 : 2);
      const tree = grammar.parse(doc, fragments);
      fragments = TreeFragment.addTree(tree, fragments);
      const actual = outline(tree), expected = outline(grammar.parse(doc));
      if (actual !== expected) expect(actual.split(" "), JSON.stringify({ before, from, to, insert })).toEqual(expected.split(" "));
    }
  }
});

it("reads front matter once its opening line becomes the first line", () => {
  const body = `---\ntitle: x\n---\n\n${"long text ".repeat(40)}\n\nend\n`, doc = `intro\n\n${body}`;
  const fragments = TreeFragment.applyChanges(TreeFragment.addTree(grammar.parse(doc)), [{ fromA: 0, toA: 7, fromB: 0, toB: 0 }], 2);
  expect(outline(grammar.parse(body, fragments))).toBe(outline(grammar.parse(body)));
});
