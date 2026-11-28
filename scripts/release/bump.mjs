// Sets the release level of the shared version explicitly. Changesets derives each package's level from
// its changesets and carries a minor change of a peer dependency to a major bump of its dependents, so the
// level of a release is chosen here instead: the shared version moves by the requested level and every
// package of that version is written with the result.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Release levels `--bump` accepts. */
export const releaseLevels = ["patch", "minor", "major"];

/**
 * @param {string} version - Current `major.minor.patch` version.
 * @param {string} level - One of `releaseLevels`.
 * @returns {string} The next version at that level.
 */
export function nextVersion(version, level) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/u.exec(version);
  if (!match) throw new Error(`Cannot bump the non-release version ${version}.`);
  const [major, minor, patch] = match.slice(1).map(Number);
  if (level === "major") return `${major + 1}.0.0`;
  if (level === "minor") return `${major}.${minor + 1}.0`;
  if (level === "patch") return `${major}.${minor}.${patch + 1}`;
  throw new Error(`Unknown release level ${level}; use ${releaseLevels.join(", ")}.`);
}

/**
 * Reads `--bump <level>` or `--bump=<level>` from the command line.
 * @param {string[]} args - Arguments after the script name.
 * @returns {string | undefined} Requested level, or undefined when absent.
 */
export function readBumpLevel(args) {
  const index = args.findIndex((arg) => arg === "--bump" || arg.startsWith("--bump="));
  if (index < 0) return undefined;
  const level = args[index].includes("=") ? args[index].slice("--bump=".length) : args[index + 1];
  if (!releaseLevels.includes(level)) throw new Error(`--bump needs one of ${releaseLevels.join(", ")}.`);
  return level;
}

/**
 * The shared version is the one most released packages move from; packages outside the fixed group keep
 * the version changesets gave them.
 * @param {{ oldVersion: string }[]} releases - Planned releases.
 * @returns {string} Shared version before the release.
 */
export function sharedOldVersion(releases) {
  const counts = new Map();
  for (const { oldVersion } of releases) counts.set(oldVersion, (counts.get(oldVersion) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

/**
 * Rewrites the version changesets wrote for each shared-version package, in its manifest and in the
 * heading of its newest changelog entry.
 * @param {{ name: string, oldVersion: string, newVersion: string }[]} releases - Applied releases.
 * @param {Map<string, string>} directories - Package directory by name.
 * @param {string} target - Version to write.
 * @returns {number} Packages rewritten.
 */
export function retargetReleases(releases, directories, target) {
  const shared = sharedOldVersion(releases);
  let rewritten = 0;
  for (const { name, oldVersion, newVersion } of releases) {
    if (oldVersion !== shared || newVersion === target) continue;
    const directory = directories.get(name);
    if (!directory) throw new Error(`No package directory for ${name}.`);
    const manifestPath = join(directory, "package.json");
    const manifest = readFileSync(manifestPath, "utf8");
    writeFileSync(manifestPath, manifest.replace(`"version": "${newVersion}"`, `"version": "${target}"`));
    const changelogPath = join(directory, "CHANGELOG.md");
    try {
      const changelog = readFileSync(changelogPath, "utf8");
      writeFileSync(changelogPath, changelog.replace(`\n## ${newVersion}\n`, `\n## ${target}\n`));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    rewritten += 1;
  }
  return rewritten;
}
