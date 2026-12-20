import { setTimeout as delay } from "node:timers/promises";

/**
 * Read npm metadata. A network or decoding failure must never mark a version as unpublished.
 * @param {string} registry - Registry origin.
 * @param {string} name - Package name including its scope.
 * @param {string} [version] - Exact version, or omit to read the full package document.
 * @returns {Promise<object | undefined>} Registry document, or undefined only for a 404.
 */
export async function readRegistryDocument(registry, name, version) {
  const spec = version ? `${name}@${version}` : name;
  const url = `${registry}/${name.replace("/", "%2f")}${version ? "/" + version : ""}`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000)
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 404) return undefined;
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (data?.name !== name || (version && data.version !== version)) throw new Error("Unexpected package metadata");
      return data;
    } catch (cause) {
      if (attempt === 3) throw new Error(`${spec}: ${registry} lookup failed: ${cause.message}`, { cause });
      await delay(2000 * attempt);
    }
  }
}
