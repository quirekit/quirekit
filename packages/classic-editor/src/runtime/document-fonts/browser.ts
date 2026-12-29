const classicLocalFontProbeTimeoutMs = 1_000;

/** Monotonic id used only to isolate browser local-font probes. */
let nextFontProbeId = 1;

/**
 * Uses `FontFace local()` to test an exact installed family without CSS fallback.
 *
 * @param ownerDocument - Document whose browser realm owns the font API.
 * @param family - Exact local family name.
 * @returns Whether the local face loaded.
 */
export async function probeClassicLocalFontFace(
  ownerDocument: Document,
  family: string
): Promise<boolean> {
  const FontFaceConstructor = ownerDocument.defaultView?.FontFace
    ?? globalThis.FontFace;
  if (typeof FontFaceConstructor !== "function") return false;
  try {
    const alias = `QuireKit font availability ${nextFontProbeId++}`;
    const source = `local("${escapeCssString(family)}")`;
    return await loadClassicLocalFontFace(
      new FontFaceConstructor(alias, source),
      classicLocalFontProbeTimeoutMs
    );
  } catch {
    return false;
  }
}

/**
 * Loads an exact family already registered by application-owned CSS or FontFace.
 *
 * FontFaceSet.load alone is not an exact availability probe because an absent
 * family may complete through browser fallback. Enumerating the set first
 * proves that the application registered the requested family without making
 * Classic own or import its assets.
 *
 * @param fonts - Owner document FontFaceSet.
 * @param family - Exact registered family name.
 * @returns Whether at least one matching registered face loaded.
 */
export async function probeClassicRegisteredFontFace(
  fonts: FontFaceSet | undefined,
  family: string
): Promise<boolean> {
  if (fonts === undefined || typeof fonts.forEach !== "function") return false;
  const normalizedFamily = normalizeCssFontFamily(family);
  const matchingFaces: FontFace[] = [];
  fonts.forEach((face) => {
    if (normalizeCssFontFamily(face.family) === normalizedFamily) {
      matchingFaces.push(face);
    }
  });
  // One loaded face proves the family; loading every face would download each weight and subset of a CJK family.
  for (const face of matchingFaces.sort((left, right) => probeFacePreference(left) - probeFacePreference(right))) {
    try {
      await face.load();
      return true;
    } catch {
      // Try the next face of the family.
    }
  }
  return false;
}

/**
 * Ranks a face for the availability probe; smaller is tried first.
 * Regular faces whose subset holds basic Latin text are the cheapest to load.
 *
 * @param face - Registered face of the probed family.
 * @returns Preference rank.
 */
function probeFacePreference(face: FontFace): number {
  const style = face.style === undefined || face.style === "normal" ? 0 : 1;
  const weight = Math.abs((Number.parseInt(face.weight ?? "400", 10) || 400) - 400);
  return style * 10_000 + weight * 10 + (coversBasicLatin(face.unicodeRange) ? 0 : 1);
}

/**
 * Tells whether a face's unicode range includes the letter A.
 *
 * @param range - CSS `unicode-range` value; empty or absent means every character.
 * @returns Whether the range covers basic Latin.
 */
function coversBasicLatin(range: string | undefined): boolean {
  if (!range) return true;
  return range.split(",").some((part) => {
    const [start, end = start] = part.trim().replace(/^U\+/iu, "").split("-");
    const low = Number.parseInt(start!.replaceAll("?", "0"), 16);
    const high = Number.parseInt(end!.replaceAll("?", "F"), 16);
    return low <= 0x41 && 0x41 <= high;
  });
}

/**
 * Bounds browser `local()` probes that otherwise may remain pending indefinitely.
 *
 * @param face - Isolated local-only probe face.
 * @param timeoutMs - Maximum wait before treating the family as unavailable.
 * @returns Whether the local face loaded before the deadline.
 */
async function loadClassicLocalFontFace(
  face: FontFace,
  timeoutMs: number
): Promise<boolean> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      face.load(),
      new Promise<never>((_resolve, reject) => {
        timeout = setTimeout(
          () => reject(new DOMException("Local font probe timed out", "TimeoutError")),
          timeoutMs
        );
      })
    ]);
    return true;
  } catch {
    return false;
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
  }
}

/**
 * Escapes one family for a double-quoted CSS string.
 *
 * @param value - Unescaped family name.
 * @returns CSS string content.
 */
function escapeCssString(value: string): string {
  return value.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

/**
 * Normalizes a single CSS family token for exact FontFaceSet comparison.
 *
 * @param value - FontFace family descriptor or logical family.
 * @returns Case-insensitive unquoted family identity.
 */
function normalizeCssFontFamily(value: string): string {
  const trimmed = value.trim();
  const unquoted = (
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith("'") && trimmed.endsWith("'"))
  )
    ? trimmed.slice(1, -1)
    : trimmed;
  return unquoted.trim().toLocaleLowerCase();
}
