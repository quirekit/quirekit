import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { nextVersion, readBumpLevel, retargetReleases, sharedOldVersion } from "./bump.mjs";

test("moves the shared version by the requested level", () => {
  assert.equal(nextVersion("0.0.3", "patch"), "0.0.4");
  assert.equal(nextVersion("0.0.3", "minor"), "0.1.0");
  assert.equal(nextVersion("0.4.7", "major"), "1.0.0");
  assert.throws(() => nextVersion("0.1.0-beta.1", "patch"));
  assert.throws(() => nextVersion("0.1.0", "huge"));
});

test("reads --bump in both spellings and rejects unknown levels", () => {
  assert.equal(readBumpLevel(["--bump", "minor"]), "minor");
  assert.equal(readBumpLevel(["--bump=major"]), "major");
  assert.equal(readBumpLevel([]), undefined);
  assert.throws(() => readBumpLevel(["--bump", "giant"]));
});

test("rewrites manifests and the newest changelog heading of shared-version packages only", (context) => {
  const root = mkdtempSync(join(tmpdir(), "quirekit-bump-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (name, version) => {
    const directory = join(root, name);
    mkdirSync(directory);
    writeFileSync(join(directory, "package.json"), `{\n  "name": "${name}",\n  "version": "${version}"\n}\n`);
    writeFileSync(join(directory, "CHANGELOG.md"), `# ${name}\n\n## ${version}\n\n- Change\n\n## 0.0.3\n\n- Earlier\n`);
    return [name, directory];
  };
  const directories = new Map([write("a", "0.0.4"), write("b", "1.0.0"), write("outside", "2.1.1")]);
  const releases = [
    { name: "a", oldVersion: "0.0.3", newVersion: "0.0.4" },
    { name: "b", oldVersion: "0.0.3", newVersion: "1.0.0" },
    { name: "outside", oldVersion: "2.1.0", newVersion: "2.1.1" }
  ];
  assert.equal(sharedOldVersion(releases), "0.0.3");
  assert.equal(retargetReleases(releases, directories, "0.1.0"), 2);
  assert.match(readFileSync(join(root, "a/package.json"), "utf8"), /"version": "0.1.0"/u);
  assert.match(readFileSync(join(root, "b/package.json"), "utf8"), /"version": "0.1.0"/u);
  assert.match(readFileSync(join(root, "outside/package.json"), "utf8"), /"version": "2.1.1"/u);
  assert.equal(readFileSync(join(root, "a/CHANGELOG.md"), "utf8"), "# a\n\n## 0.1.0\n\n- Change\n\n## 0.0.3\n\n- Earlier\n");
});
