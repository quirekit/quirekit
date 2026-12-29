import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, posix, relative } from "node:path";
import { gunzipSync } from "node:zlib";
import { transform } from "esbuild";

const scriptFile = /\.(?:m|c)?js$/u;
const declarationFile = /\.d\.(?:m|c)?ts$/u;
const sourceFile = /\.(?:m|c)?tsx?$|\.vue$/u;
const styleImport = /@import\s+(?:url\(\s*)?["']?(\.{1,2}\/[^"')\s]+)/gu;
const sourceMapComment = /^\/\/# sourceMappingURL=.*$/gmu;

/**
 * @param {string} directory - Extracted package root.
 * @returns {string[]} Package-relative paths of every file.
 */
export function listFiles(directory) {
  const out = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      if (statSync(path).isDirectory()) walk(path);
      else out.push(relative(directory, path).replaceAll("\\", "/"));
    }
  };
  walk(directory);
  return out;
}

/**
 * @param {string} directory - Directory to prune bottom-up.
 * @returns {boolean} Whether `directory` itself ended up empty.
 */
function removeEmptyDirectories(directory) {
  let empty = true;
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory() && removeEmptyDirectories(path)) rmSync(path, { recursive: true });
    else empty = false;
  }
  return empty;
}

/**
 * Follows the relative `@import`s of the stylesheets a package exports.
 * @param {string} directory - Extracted package root.
 * @param {object} manifest - Package manifest.
 * @returns {{ files: Set<string>, missing: string[] }} Package-relative stylesheets, and imports with no packed file.
 */
export function exportedStyles(directory, manifest) {
  const files = new Set();
  const missing = [];
  const pending = exportTargets(manifest.exports).filter((target) => target.endsWith(".css"));
  while (pending.length > 0) {
    const file = pending.pop();
    if (files.has(file) || !existsSync(join(directory, file))) continue;
    files.add(file);
    for (const [, target] of readFileSync(join(directory, file), "utf8").matchAll(styleImport)) {
      const path = posix.join(posix.dirname(file), target);
      if (existsSync(join(directory, path))) pending.push(path);
      else missing.push(`${file} imports ${target}`);
    }
  }
  return { files, missing };
}

/**
 * Turns a packed workspace package into a compiled-only commercial artifact, in place.
 * `src` files survive only when `files` lists them one by one or an exported stylesheet reaches them.
 * @param {string} directory - Extracted `package/` directory of the tarball.
 * @returns {Promise<object>} The rewritten manifest.
 */
export async function compileArtifact(directory) {
  const manifest = JSON.parse(readFileSync(join(directory, "package.json"), "utf8"));
  const listed = new Set((manifest.files ?? []).filter((entry) => entry.startsWith("src/") && !entry.includes("*")));
  for (const file of exportedStyles(directory, manifest).files) if (file.startsWith("src/")) listed.add(file);

  // Phase 1: drop source and source maps before anything is minified.
  for (const file of listFiles(directory)) {
    if (file.endsWith(".map") || (file.startsWith("src/") && !listed.has(file))) rmSync(join(directory, file));
  }
  removeEmptyDirectories(directory);

  // Phase 2: minify each emitted script on its own; bundling stays as the package build left it.
  for (const file of listFiles(directory)) {
    const path = join(directory, file);
    if (declarationFile.test(file)) {
      writeFileSync(path, readFileSync(path, "utf8").replace(sourceMapComment, ""));
    } else if (scriptFile.test(file)) {
      const code = readFileSync(path, "utf8").replace(sourceMapComment, "");
      const result = await transform(code, { loader: "js", minify: true, legalComments: "inline", target: "esnext", charset: "utf8" });
      writeFileSync(path, result.code);
    }
  }

  // Phase 3: the published manifest keeps runtime metadata only.
  delete manifest.private;
  delete manifest.scripts;
  delete manifest.devDependencies;
  if (manifest.files) manifest.files = [...manifest.files.filter((entry) => !entry.startsWith("src")), ...listed];
  writeFileSync(join(directory, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

/**
 * @param {unknown} node - An `exports` subtree.
 * @param {string[]} out - Collected `./` targets.
 * @returns {string[]} Concrete file targets (pattern targets are skipped).
 */
function exportTargets(node, out = []) {
  if (typeof node === "string") {
    if (node.startsWith("./") && !node.includes("*")) out.push(node.slice(2));
  } else if (node && typeof node === "object") {
    for (const value of Object.values(node)) exportTargets(value, out);
  }
  return out;
}

/**
 * Checks a compiled artifact for leaked source, missing license files and dangling exports.
 * @param {string} directory - Extracted, compiled package directory.
 * @param {object} manifest - Its rewritten manifest.
 * @param {string} licenseHeading - First line every commercial license file starts with.
 * @returns {string[]} Problems, prefixed with the package name.
 */
export function verifyArtifact(directory, manifest, licenseHeading) {
  const errors = [];
  const files = listFiles(directory);
  const license = join(directory, "LICENSE.md");
  if (!existsSync(license) || !readFileSync(license, "utf8").startsWith(licenseHeading)) errors.push("LICENSE.md is not the commercial license");
  if (!files.includes("THIRD_PARTY_NOTICES.md")) errors.push("THIRD_PARTY_NOTICES.md is missing");
  if (manifest.license !== "SEE LICENSE IN LICENSE.md") errors.push(`license field is ${manifest.license}`);
  for (const file of files) {
    if (file.endsWith(".map")) errors.push(`source map shipped: ${file}`);
    else if (sourceFile.test(file) && !declarationFile.test(file)) errors.push(`source file shipped: ${file}`);
  }
  for (const target of exportTargets(manifest.exports)) {
    if (!files.includes(target)) errors.push(`export target missing: ${target}`);
  }
  for (const problem of exportedStyles(directory, manifest).missing) errors.push(`stylesheet missing: ${problem}`);
  if (readFileSync(join(directory, "package.json"), "utf8").includes("workspace:")) errors.push("workspace: protocol left in package.json");
  return errors.map((error) => `${manifest.name}: ${error}`);
}

/**
 * Lists the raw entry names of a gzipped tarball, including the metadata entries that
 * platform tar tools hide when listing.
 * @param {string} path - Tarball path.
 * @returns {string[]} Entry names in archive order.
 */
export function tarballEntries(path) {
  const bytes = gunzipSync(readFileSync(path));
  const names = [];
  // Each entry is a 512-byte header followed by its content padded to 512 bytes.
  for (let offset = 0; offset + 512 <= bytes.length;) {
    const name = bytes.subarray(offset, offset + 100).toString("utf8").replace(/\0.*$/su, "");
    if (name === "") break;
    const prefix = bytes.subarray(offset + 345, offset + 500).toString("utf8").replace(/\0.*$/su, "");
    const size = Number.parseInt(bytes.subarray(offset + 124, offset + 136).toString("utf8").replace(/\0.*$/su, "").trim() || "0", 8);
    names.push(prefix === "" ? name : `${prefix}/${name}`);
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return names;
}
