import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { standardSchemaFingerprints, upstreamSchemaSource } from "../schema/manifest";
import {
  checkStandardSchemaFiles,
  compileStandardSchemas,
  type StandardSchemaSet
} from "../schema/set";

/** Environment variable that overrides the schema cache directory. */
export const schemaDirectoryVariable = "QUIREKIT_OFD_XSD_DIR";

/** Environment variable that makes a missing schema cache an error instead of a skip, for CI. */
export const schemaRequiredVariable = "QUIREKIT_OFD_XSD_REQUIRED";

/**
 * Resolves the local directory holding the standard schemas.
 *
 * @returns `QUIREKIT_OFD_XSD_DIR` when set, otherwise `~/.cache/quirekit/ofd-standard-xsd`.
 */
export function schemaCacheDirectory(): string {
  return (
    process.env[schemaDirectoryVariable] ??
    join(homedir(), ".cache", "quirekit", "ofd-standard-xsd")
  );
}

/**
 * Loads and compiles the cached standard schemas.
 *
 * @param directory - Cache directory; defaults to {@link schemaCacheDirectory}.
 * @returns Compiled schemas, or undefined when the cache is absent.
 * @throws Error when the cache exists but differs from the standard, or is absent while `QUIREKIT_OFD_XSD_REQUIRED=1`.
 */
export function loadCachedStandardSchemas(directory = schemaCacheDirectory()): StandardSchemaSet | undefined {
  const files = loadCachedStandardSchemaFiles(directory);
  return files && compileStandardSchemas(files);
}

/**
 * Loads the installed appendix texts for a caller that will check their fingerprints before compiling.
 * @param directory - Cache directory; defaults to the same location as the conformance CLI.
 * @returns Appendix texts, or undefined when the optional cache is absent.
 * @throws Error when the cache is required by the environment and is absent.
 */
export function loadCachedStandardSchemaFiles(directory = schemaCacheDirectory()): ReadonlyMap<string, string> | undefined {
  if (!existsSync(join(directory, "Page.xsd"))) {
    if (process.env[schemaRequiredVariable] !== "1") {
      return undefined;
    }
    throw new Error(
      `${schemaRequiredVariable}=1 要求有标准 XSD，但 ${directory} 下没有附录 A 的 XSD；` +
        "运行 node packages/ofd/scripts/ofd-conformance.mjs install-schemas 安装。"
    );
  }
  return readSchemaDirectory(directory);
}

/**
 * Installs the standard schemas into the cache, from a local copy or the pinned upstream.
 *
 * A local copy may use the appendix title `Definition.xsd`; it is stored as
 * `Definitions.xsd`, the spelling every include uses.
 *
 * @param source - Local directory with the appendix schemas; downloads the pinned upstream when omitted.
 * @param directory - Cache directory; defaults to {@link schemaCacheDirectory}.
 * @returns The cache directory written.
 * @throws Error when the files do not match the standard fingerprints.
 */
export async function installStandardSchemas(
  source?: string,
  directory = schemaCacheDirectory()
): Promise<string> {
  const files = source ? readSchemaDirectory(source) : await downloadUpstreamSchemas();
  const problems = checkStandardSchemaFiles(files);

  if (problems.length > 0) {
    throw new Error(`未安装：${problems.join("；")}`);
  }

  mkdirSync(directory, { recursive: true });

  for (const file of Object.keys(standardSchemaFingerprints)) {
    writeFileSync(join(directory, file), files.get(file)!);
  }
  return directory;
}

/**
 * Reads every schema file in a directory.
 *
 * @param directory - Directory to read.
 * @returns Schema texts by file name, with `Definition.xsd` renamed to `Definitions.xsd`.
 */
function readSchemaDirectory(directory: string): Map<string, string> {
  const files = new Map<string, string>();
  for (const name of readdirSync(directory).filter(file => file.endsWith(".xsd"))) {
    files.set(
      name === "Definition.xsd" ? "Definitions.xsd" : name,
      readFileSync(join(directory, name), "utf8")
    );
  }
  return files;
}

/**
 * Downloads the pinned upstream transcription and removes its local extensions.
 *
 * @returns Schema texts by file name.
 * @throws Error when a download fails.
 */
async function downloadUpstreamSchemas(): Promise<Map<string, string>> {
  const { repository, commit, directory } = upstreamSchemaSource;
  const base = `${repository.replace("https://github.com/", "https://raw.githubusercontent.com/")}/${commit}/${directory}`;
  const files = new Map<string, string>();

  for (const file of Object.keys(standardSchemaFingerprints)) {
    const response = await fetch(`${base}/${file}`);
    if (!response.ok) {
      throw new Error(`下载 ${file} 失败：HTTP ${response.status}`);
    }
    files.set(file, removeUpstreamExtensions(file, await response.text()));
  }
  return files;
}

/**
 * Restores the appendix declarations where the upstream copy extends them.
 *
 * @param file - Schema file name.
 * @param text - Upstream file text.
 * @returns Text whose declarations match the appendix.
 */
function removeUpstreamExtensions(file: string, text: string): string {
  if (file === "Definitions.xsd") {
    return text.replace(/(name="AttachID"\s+type=")xs:string"/u, '$1xs:IDREF"');
  }
  if (file === "Page.xsd") {
    return text.replace(/^\s*<xs:attribute name="TransFlag"[^>]*\/>\s*$/mu, "");
  }
  if (file === "Signature.xsd") {
    return text.replace(
      /^\s*<xs:enumeration value="(?:SHA256|SHA384|SHA512|SM3|1\.2\.156\.10197\.1\.401)"\s*\/>\s*$/gmu,
      ""
    );
  }
  return text;
}
