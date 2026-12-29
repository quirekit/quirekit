import { init as initializeHarfBuzzSubset, subset as harfBuzzSubset } from "hb-subset-wasm";

let runtimeInitialization: Promise<void> | undefined;

/**
 * Subsets one standalone face through the pinned HarfBuzz WebAssembly runtime.
 *
 * @param source - Complete standalone sfnt bytes.
 * @param codePoints - Normalized Unicode scalars to retain.
 * @param preserveHinting - Whether TrueType hinting programs remain.
 * @param preserveKerning - Whether kerning positioning tables remain.
 * @param glyphs - Glyph IDs to keep, and whether source glyph numbering is retained.
 * @param preserveNames - Whether the original naming records are carried through unchanged.
 * @returns Source-flavor-preserving subset bytes.
 */
export async function subsetWithHarfBuzz(
  source: Uint8Array,
  codePoints: readonly number[],
  preserveHinting: boolean,
  preserveKerning: boolean,
  glyphs: { readonly ids: readonly number[]; readonly retain: boolean },
  preserveNames: boolean
): Promise<Uint8Array> {
  await ensureHarfBuzzSubsetRuntime();
  return harfBuzzSubset(source, {
    unicodes: [...codePoints],
    ...glyphs.ids.length ? { glyphIds: [...glyphs.ids] } : {},
    ...glyphs.retain ? { retainGids: true } : {},
    ...preserveNames ? { passthroughTables: ["name"] } : {},
    noHinting: !preserveHinting,
    dropTables: [
      ...(preserveKerning ? [] : ["GPOS", "kern", "kerx"]),
      ...(preserveHinting ? [] : ["gasp"])
    ]
  });
}

/**
 * Initializes the shared runtime once while allowing a failed load to retry.
 *
 * @returns Completion of WebAssembly initialization.
 */
async function ensureHarfBuzzSubsetRuntime(): Promise<void> {
  runtimeInitialization ??= initializeRuntime().catch((error: unknown) => {
    runtimeInitialization = undefined;
    throw error;
  });
  return runtimeInitialization;
}

/**
 * Loads the package-owned WebAssembly asset in browser or Node runtimes.
 *
 * Source/HMR modules resolve the pinned dependency asset. The published bundle
 * resolves the copy emitted beside `dist/index.mjs`.
 *
 * @returns Completion of third-party runtime initialization.
 */
async function initializeRuntime(): Promise<void> {
  const failures: string[] = [];
  for (const wasmUrl of harfBuzzSubsetWasmUrls()) {
    try {
      if (wasmUrl.protocol === "file:") {
        const { readFile } = await import("node:fs/promises");
        await initializeHarfBuzzSubset(await readFile(wasmUrl));
        return;
      }

      const response = await fetch(wasmUrl);

      if (!response.ok) {
        failures.push(`${wasmUrl.href} (${response.status})`);
        continue;
      }

      await initializeHarfBuzzSubset(await response.arrayBuffer());
      return;
    } catch (error) {
      failures.push(`${wasmUrl.href} (${error instanceof Error ? error.message : String(error)})`);
    }
  }
  throw new Error(`Could not load the OFD font subset runtime: ${failures.join("; ")}.`);
}

/**
 * Lists where the runtime may be. Both are static `new URL()` expressions so a bundler rewrites each to its emitted
 * asset: the copy beside the published `dist/index.mjs`, and the dependency asset when an application bundles this
 * package from source, where the module URL no longer tells the two apart.
 *
 * @returns Candidate URLs ordered for the module's runtime.
 */
function harfBuzzSubsetWasmUrls(): URL[] {
  const published = new URL("./hb-subset.wasm", import.meta.url);
  const dependency = new URL("../../../node_modules/hb-subset-wasm/dist/hb-subset.wasm", import.meta.url);
  // Asset-aware bundlers rewrite the dependency URL. A plain JS chunk can
  // instead carry both paths verbatim and deploy only the adjacent WASM file.
  const module = new URL(import.meta.url);
  const rewritten = !dependency.pathname.endsWith("/node_modules/hb-subset-wasm/dist/hb-subset.wasm");
  const source = module.protocol !== "file:" && (module.pathname.endsWith(".ts") || rewritten);
  return source ? [dependency, published] : [published, dependency];
}
