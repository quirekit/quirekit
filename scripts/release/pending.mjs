#!/usr/bin/env node
// Lists the public packages whose current version is not on npm yet, so the release workflow can
// stop before installing and building when a push carries no new version. Needs no installed
// dependencies. Under GitHub Actions it writes `count` and `version` (the version every pending
// package shares, empty when they differ or none are pending) to $GITHUB_OUTPUT.

import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { readPolicy, readWorkspace } from "../licensing/workspace.mjs";
import { readRegistryDocument } from "./npm/metadata.mjs";

const root = resolve(import.meta.dirname, "../..");
// The public tree's policy has no commercial list; the maintainers' tree keeps those unpublished.
const commercial = readPolicy(root).packages?.commercial ?? [];
const packages = readWorkspace(root)
  .map(({ directory, manifest }) => ({ directory, manifest }))
  .filter(({ directory, manifest }) =>
    directory !== "" && !manifest.private && !commercial.includes(manifest.name));

const registry = "https://registry.npmjs.org";
const batchSize = 6;
const pending = [];
for (let index = 0; index < packages.length; index += batchSize) {
  const batch = packages.slice(index, index + batchSize);
  const states = await Promise.all(batch.map(({ manifest }) => readRegistryDocument(registry, manifest.name, manifest.version)));
  batch.forEach(({ manifest }, offset) => { if (states[offset] === undefined) pending.push(manifest); });
}

const versions = [...new Set(pending.map(({ version }) => version))];
const version = versions.length === 1 ? versions[0] : "";
process.stdout.write(pending.length === 0
  ? `All ${packages.length} public packages are already on npm.\n`
  : `${pending.length} of ${packages.length} packages are not on npm yet:\n${pending.map(({ name, version: v }) => `  ${name}@${v}`).join("\n")}\n`);
if (versions.length > 1) process.stdout.write(`Pending versions differ (${versions.join(", ")}); no release tag will be created.\n`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `count=${pending.length}\nversion=${version}\n`);
