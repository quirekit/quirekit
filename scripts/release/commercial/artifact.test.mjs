import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { compileArtifact, listFiles, verifyArtifact } from "./artifact.mjs";

/**
 * @param {Record<string, string>} files - Package-relative paths and their text.
 * @param {(directory: string) => Promise<void>} run - Assertions on the package directory.
 * @returns {Promise<void>} Resolves after the directory is removed.
 */
async function withPackage(files, run) {
  const directory = mkdtempSync(join(tmpdir(), "quirekit-artifact-"));
  try {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(directory, path)), { recursive: true });
      writeFileSync(join(directory, path), text);
    }
    await run(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/**
 * @param {string} styles - Text of the exported stylesheet.
 * @returns {Record<string, string>} A packed commercial package that exports a stylesheet from `src`.
 */
const packed = (styles) => ({
  "package.json": JSON.stringify({
    name: "@quirekit/example", private: true, license: "SEE LICENSE IN LICENSE.md", files: ["dist", "src"],
    exports: { ".": "./dist/index.mjs", "./styles.css": "./src/styles.css" }
  }),
  "LICENSE.md": "Commercial\n", "THIRD_PARTY_NOTICES.md": "", "dist/index.mjs": "export const value = 1;\n",
  "dist/index.mjs.map": "{}", "src/index.ts": "export const value = 1;\n", "src/styles.css": styles,
  "src/panel/list.css": "a{}", "src/panel/item.css": "b{}", "src/unused.css": "c{}"
});

test("keeps exported stylesheets and the files they import, and no source", async () => {
  await withPackage(packed('@import "@quirekit/other/styles.css";\n@import "./panel/list.css";\n@import url(./panel/item.css);\n'), async (directory) => {
    const manifest = await compileArtifact(directory);
    assert.deepEqual(listFiles(directory).filter((file) => file.startsWith("src/")).sort(),
      ["src/panel/item.css", "src/panel/list.css", "src/styles.css"]);
    assert.deepEqual(verifyArtifact(directory, manifest, "Commercial"), []);
    assert.equal(JSON.parse(readFileSync(join(directory, "package.json"), "utf8")).files.includes("src"), false);
  });
});

test("reports a stylesheet import that is not packed", async () => {
  await withPackage(packed('@import "./missing.css";\n'), async (directory) => {
    const manifest = await compileArtifact(directory);
    assert.deepEqual(verifyArtifact(directory, manifest, "Commercial"),
      ["@quirekit/example: stylesheet missing: src/styles.css imports ./missing.css"]);
  });
});
