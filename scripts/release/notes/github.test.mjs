import assert from "node:assert/strict";
import test from "node:test";
import { githubBody } from "./github.mjs";

const link = "https://github.com/org/project/releases/download/v1/release-notes.md";
const header = ["### Patch Changes", "", "#### `@demo/core`", ""];
const change = "- Open `v1.2` files. Extra details.\n\n  可打开 `v1.2` 文件。更多说明。";

test("keeps the entire bilingual Markdown at GitHub's character limit", () => {
  const prefix = [...header, change, ""];
  const lines = [...prefix, "文".repeat(125_000 - prefix.join("\n").length - 2)];
  const full = lines.join("\n") + "\n";
  assert.equal(full.length, 125_000);
  assert.equal(githubBody(lines, link), full);
});

test("shortens explanations without losing a package, change, translation or footer", () => {
  const details = "Extra information. ".repeat(7000);
  const long = `- New in \`v1.2\`. ${details}\n\n  新增 \`v1.2\`。更多说明。`;
  const second = "#### `@demo/ui`, `@demo/view`";
  const footer = "Published.\n\n已发布。";
  const lines = [...header, long, "", second, "", change, "", footer];
  const result = githubBody(lines, link);
  assert.ok(result.length <= 125_000);
  assert.ok(result.startsWith("### Patch Changes\n\n"));
  assert.ok(result.includes(link));
  assert.ok(result.includes(`${header[2]}\n\n- New in \`v1.2\`.\n\n  新增 \`v1.2\`。\n\n${second}\n\n`));
  assert.ok(result.endsWith(`${change}\n\n${footer}\n`));
  assert.equal(lines[4], long);
});

test("never cuts across paragraphs, a code span or a single-sentence translation", () => {
  const detail = "Extra. ".repeat(18_000);
  for (const protectedEntry of [
    `- First. ${detail}\n\n  两项合为一句。`,
    `- First. ${detail}\n\n  More.\n\n  第一。第二。\n\n  补充。`,
    `- Run \`one. Two\` now. ${detail}\n\n  执行 \`one. Two\`。补充。`
  ]) {
    assert.throws(() => githubBody([...header, protectedEntry], link), /125000/);
  }
});

test("reserves room for the attachment even when the only saving is smaller than its link", () => {
  const lines = [...header, change, "", "文".repeat(125_000 - header.join("\n").length - change.length)];
  assert.throws(() => githubBody(lines, link), /125000/);
});
