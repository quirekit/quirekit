#!/usr/bin/env node
// Prints the GitHub release notes of one version: the entries `changeset version` wrote under
// that version in every public package's CHANGELOG.md, merged so a change shared by several
// packages appears once with the packages it touched. Pass --github-asset release-notes.md
// to save the full version and print the bounded release body for GitHub.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readPolicy, readWorkspace } from "../licensing/workspace.mjs";
import { githubBody } from "./notes/github.mjs";

const root = resolve(import.meta.dirname, "../..");
const { positionals, values } = parseArgs({ allowPositionals: true, options: { "github-asset": { type: "string" } } });
const [version] = positionals;
const asset = values["github-asset"];
if (!version || positionals.length !== 1) {
  process.stderr.write("Usage: node scripts/release/notes.mjs <version> [--github-asset release-notes.md]\n");
  process.exit(1);
}
const kinds = ["Major Changes", "Minor Changes", "Patch Changes"];

/**
 * Splits the CHANGELOG section of one version into bullet entries grouped by change kind.
 * @param {string} changelog - CHANGELOG.md text.
 * @param {string} target - Version whose section is read.
 * @returns {{ kind: string, text: string }[] | undefined} Entries in file order, or undefined for an absent version.
 */
export function sectionEntries(changelog, target) {
  const lines = changelog.split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${target}`);
  if (start < 0) return undefined;
  const entries = [];
  let kind = "Patch Changes";
  let current;
  for (const line of lines.slice(start + 1)) {
    if (/^## /u.test(line)) break;
    const heading = /^### (.+)$/u.exec(line);
    if (heading) { kind = heading[1].trim(); current = undefined; continue; }
    if (line.startsWith("- ")) { current = { kind, lines: [line] }; entries.push(current); continue; }
    if (current) current.lines.push(line);
  }
  return entries.map(({ kind: entryKind, lines: body }) => ({ kind: entryKind, text: body.join("\n").trimEnd() }));
}

// In the public checkout the export has already marked non-npm packages private.
// The maintainers' checkout must apply the same selection before counting packages.
const workspace = readWorkspace(root);
const policy = readPolicy(root);
let packages;
if (policy.packages.commercial) {
  const { publicPackages, releaseClosure } = await import("../public/select.mjs");
  const config = JSON.parse(readFileSync(join(root, "scripts/public/config.json"), "utf8"));
  const names = releaseClosure(publicPackages(workspace, config, policy), config.npmRoots);
  packages = workspace.filter(({ manifest }) => names.has(manifest.name));
} else {
  packages = workspace.filter(({ directory, manifest }) => directory !== "" && !manifest.private);
}

// Merge identical entries across packages, keeping the first-seen order.
const merged = new Map();
let published = 0;
for (const { directory, manifest } of packages) {
  const path = join(root, directory, "CHANGELOG.md");
  const entries = existsSync(path) ? sectionEntries(readFileSync(path, "utf8"), version) : undefined;
  // A version-only bump has an empty section. A package added later has no section at all.
  if (!entries && manifest.version !== version) continue;
  published++;
  for (const { kind, text } of entries ?? []) {
    const key = `${kind}\n${text}`;
    if (!merged.has(key)) merged.set(key, { kind, text, names: [] });
    merged.get(key).names.push(manifest.name);
  }
}

const out = [];
for (const kind of [...kinds, ...new Set([...merged.values()].map((entry) => entry.kind))]) {
  const entries = [...merged.values()].filter((entry) => entry.kind === kind);
  if (entries.length === 0 || out.some((line) => line === `### ${kind}`)) continue;
  out.push(`### ${kind}`, "");
  // Show changes shared by the same packages under one heading.
  const groups = Map.groupBy(entries, ({ names }) => names.map((name) => `\`${name}\``).join(", "));
  for (const [heading, changes] of groups) {
    out.push(`#### ${heading}`, "");
    for (const { text } of changes) out.push(text, "");
  }
}
if (out.length === 0) out.push("No user-facing changes in this version.", "", "此版本没有面向用户的改动。", "");
out.push(`This release includes ${published} open-source packages on npm at \`${version}\`.`, "",
  `本次发布包含 ${published} 个开源包，npm 版本为 \`${version}\`。`);
const full = `${out.join("\n")}\n`;
if (asset) {
  const repo = process.env.GITHUB_REPOSITORY ?? "quirekit/quirekit";
  const url = `https://github.com/${repo}/releases/download/v${version}/${encodeURIComponent(basename(asset))}`;
  const body = githubBody(out, url);
  writeFileSync(asset, full);
  process.stdout.write(body);
} else {
  process.stdout.write(full);
}
