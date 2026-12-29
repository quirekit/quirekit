import { copySourceArchive, readSourceArchive, resolveSourceLocation, writeSourceArchive } from "../../archive";
import { findEncryptedSourceArchiveMember } from "../../archive-directory";
import { ofdNamespace, parseSourceXml } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";
import { archiveEnvelopeBlockers } from "../admission";
import type { OFDArchiveDecryptor } from "./types";

const manifest = "Encryptions.xml";

/**
 * Restore an isolated plaintext working package using GM/T 0099 C.3 and C.4 before opening OFD.xml.
 * The provider performs cryptography. No password, private key or plaintext is written to disk.
 * @param input - Original OFD ZIP, owned by the caller.
 * @param decrypt - Authorized authenticated decryption supplied by the host.
 * @returns A fresh clear package, or undefined for a package with no protection manifest.
 */
export async function decryptOFDArchiveEntries(input: Uint8Array, decrypt: OFDArchiveDecryptor): Promise<Uint8Array | undefined> {
  const original = copySourceArchive(input, {});
  if (findEncryptedSourceArchiveMember(original)) throw new Error("6.16 须先解除 ZIP 层保护。");
  const entries = readSourceArchive(original, {}), envelope = entries.get(manifest);
  if (!envelope) return;
  try {
    if (envelope.length > 1024 * 1024) throw new Error();
    const root = parseSourceXml(envelope, manifest).root;
    // Figures C.2/C.3 and tables C.2/C.3 use different root spellings.
    if (!["Encryptions", "EncryptList"].includes(root.localName) || !["", ofdNamespace].includes(root.namespace)
      || !root.children.length || root.children.length > 64) throw new Error();
    const ids = new Set<string>(), reserved = new Set([manifest]);
    let previous: string | undefined;
    const operations = root.children.map(info => {
      const id = info.attributes.get("ID")?.value, relative = info.attributes.get("Relative")?.value;
      const provider = child(info, "Provider").attributes.get("Name")?.value;
      if (info.localName !== "EncryptInfo" || info.namespace !== root.namespace || !id || ids.has(id)
        || !provider || !child(info, "EncryptScope").text.trim() || (relative !== undefined && relative !== previous)) throw new Error();
      ids.add(id);
      previous = id;
      const map = location(child(info, "EntriesMapLoc").text.trim()), key = location(child(info, "DecryptSeedLoc").text.trim());
      if (reserved.has(map) || key === map || reserved.has(key)) throw new Error();
      reserved.add(map);
      reserved.add(key);
      return { id, provider, map, key };
    });

    let remaining = 500 * 1024 * 1024;
    // Restore the most recent encryption first. A map must be complete before replacing any member.
    for (const { id, provider, map, key } of operations.reverse()) {
      // C.3 allows a clear or encrypted mapping. Ciphertext can start with '<', and
      // clear XML may have a long prologue. Only an entire parsed document is clear.
      const data = member(map);
      let list: SourceElement;
      try {
        list = parseSourceXml(data, map).root;
      } catch {
        list = parseSourceXml(await open(map, key, "mapping"), map).root;
      }
      // Never retry a well-formed but inconsistent map through a different provider path.
      if (!["EncryptedEntries", "EncryptEntries"].includes(list.localName) || list.attributes.get("ID")?.value !== id
        || !["", ofdNamespace].includes(list.namespace) || !list.children.length || list.children.length > 20000) throw new Error();
      const sources = new Set<string>(), targets = new Set<string>(), seeds = new Set<string>(), pairs = [];
      for (const item of list.children) {
        const path = location(item.attributes.get("Path")?.value, true);
        const from = location(item.attributes.get("EPath")?.value ?? "/" + path, true);
        const custom = item.attributes.get("DecryptSeedLoc")?.value;
        const seed = custom === undefined ? key : location(custom, true);
        if (item.localName !== "EncryptEntry" || item.namespace !== list.namespace || item.children.length || item.text.trim()
          || targets.has(path) || sources.has(from) || (path !== from && entries.has(path))) throw new Error();
        if (custom !== undefined && seed !== key && reserved.has(seed) && !seeds.has(seed)) throw new Error();
        seeds.add(seed);
        reserved.add(seed);
        targets.add(path);
        sources.add(from);
        pairs.push({ path, from, seed });
      }
      for (const { path, from } of pairs) if (reserved.has(path) || reserved.has(from)) throw new Error();
      for (const { path, from, seed } of pairs) {
        const clear = await open(from, seed, "entry");
        entries.delete(from);
        entries.set(path, clear);
      }

      /** @param path - Input member. @param seed - Wrapped key. @param purpose - Data kind. @returns Owned plaintext. */
      async function open(path: string, seed: string, purpose: "entry" | "mapping") {
        const bytes = member(path), descriptor = member(seed);
        remaining -= bytes.length + descriptor.length + envelope!.length;
        if (remaining < 0) throw new Error();
        const clear = await decrypt({ id, provider, purpose, path, envelope: envelope!.slice(), seed: descriptor.slice(), bytes: bytes.slice() });
        if (!(clear instanceof Uint8Array) || !clear.length || clear.length > 100 * 1024 * 1024 || (remaining -= clear.length) < 0) throw new Error();
        return Uint8Array.from(clear);
      }
    }
    for (const path of reserved) entries.delete(path);
    if (!entries.has("OFD.xml") || archiveEnvelopeBlockers(entries).length) throw new Error();
    return writeSourceArchive(entries);
  } catch {
    // Do not surface a provider exception which may contain private key material.
    throw new Error("6.16 无法核实解密授权、明密文对应关系或解密结果，未生成归档副本。");
  }

  /** @param path - Exact canonical path. @returns The required original or recovered payload. */
  function member(path: string) {
    const bytes = entries.get(path);
    if (!bytes?.length) throw new Error();
    return bytes;
  }
}

/** @param info - Encryption descriptor. @param name - Required field. @returns Its unique value. */
function child(info: SourceElement, name: string) {
  const fields = info.children.filter(node => node.localName === name && node.namespace === info.namespace);
  if (fields.length !== 1) throw new Error();
  return fields[0]!;
}

/** @param value - Package location. @param absolute - Whether C.4 requires an absolute path. @returns Canonical key. */
function location(value: string | undefined, absolute = false) {
  if (!value || (absolute && !value.startsWith("/"))) throw new Error();
  const path = resolveSourceLocation(manifest, value);
  if (value !== path && value !== "/" + path) throw new Error();
  return path;
}
