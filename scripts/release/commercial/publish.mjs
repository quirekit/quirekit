#!/usr/bin/env node
// Publishes the tarballs `pnpm release:commercial:pack` left in `.release/commercial/` to the
// public npm registry. Without `--publish` it only rehearses each upload with npm's dry run.
// A version already on the registry is skipped, so an interrupted run can simply be repeated.
// npm asks for the maintainer's own login and one-time password; this script stores neither.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { readPolicy, readWorkspace } from "../../licensing/workspace.mjs";

const root = resolve(import.meta.dirname, "../../..");
const out = join(root, ".release/commercial");
const registry = "https://registry.npmjs.org/";
const publish = process.argv.includes("--publish");
const policy = readPolicy(root);
const batch = readWorkspace(root).filter(({ directory, manifest }) =>
  directory.startsWith("packages/") && policy.packages.commercial.includes(manifest.name)
  && !(policy.unreleased ?? []).includes(manifest.name));

/**
 * @param {string[]} args - npm arguments.
 * @param {"inherit" | "pipe"} stdio - Whether npm talks to the terminal.
 * @returns {{ status: number | null, stdout: string }} Exit status and captured output.
 */
function npm(args, stdio) {
  const result = spawnSync("npm", [...args, "--registry", registry], { cwd: root, stdio, encoding: "utf8" });
  return { status: result.status, stdout: result.stdout ?? "" };
}

const missing = batch.filter(({ manifest }) => !existsSync(join(out, `${manifest.name.slice(1).replace("/", "-")}-${manifest.version}.tgz`)));
if (missing.length > 0) {
  process.stderr.write(`Run \`pnpm release:commercial:pack\` first; ${missing.length} tarballs are missing, for example ${missing[0].manifest.name}.\n`);
  process.exit(1);
}

let uploaded = 0, skipped = 0;
for (const { manifest } of batch) {
  const spec = `${manifest.name}@${manifest.version}`;
  if (npm(["view", spec, "version"], "pipe").stdout.trim() === manifest.version) {
    skipped += 1;
    continue;
  }
  const tarball = join(out, `${manifest.name.slice(1).replace("/", "-")}-${manifest.version}.tgz`);
  const { status } = npm(["publish", tarball, "--access", "public", ...(publish ? [] : ["--dry-run"])], "inherit");
  if (status !== 0) {
    process.stderr.write(`\nStopped at ${spec}; ${uploaded} uploaded before it. Repeat the command to continue.\n`);
    process.exit(1);
  }
  uploaded += 1;
}
process.stdout.write(`\n${publish ? "Published" : "Dry run passed for"} ${uploaded} commercial packages; ${skipped} were already on npm.` +
  `${publish ? "" : " Nothing was uploaded; add --publish to upload."}\n`);
