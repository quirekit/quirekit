import type { OFDSealPlacementGroup, OFDSealPlacements, OFDSealPlacementStamp } from "./types";

const box = /^-?\d+(?:\.\d+)?(?: -?\d+(?:\.\d+)?){3}$/u;
const kinds = new Set(["single", "riding", "every-page", "area"]);

/**
 * @param condition - Check.
 * @param message - Chinese reason.
 */
function check(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`章位数据无效：${message}`);
  }
}

/**
 * @param value - Candidate.
 * @returns Whether it is a plain object.
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * @param value - Candidate box.
 * @param positive - Whether width and height must be positive.
 * @returns Whether it is a valid `ST_Box`.
 */
function validBox(value: unknown, positive = true): value is string {
  if (typeof value !== "string" || !box.test(value.trim())) {
    return false;
  }
  const [, , width, height] = value.trim().split(" ").map(Number);
  return !positive || (width! > 0 && height! > 0);
}

/**
 * @param value - Candidate stamp.
 * @param where - Diagnostic position.
 * @returns Checked stamp.
 */
function readStamp(value: unknown, where: string): OFDSealPlacementStamp {
  check(isObject(value), `${where}不是对象。`);
  check(typeof value.document === "string" && value.document, `${where}缺少 document。`);
  check(
    typeof value.pageRef === "string" && /^\d+$/u.test(value.pageRef),
    `${where}的 pageRef 不是页面 ID。`
  );
  check(validBox(value.boundary), `${where}的 boundary 不是有效的 ST_Box。`);
  check(value.clip === undefined || validBox(value.clip), `${where}的 clip 不是有效的 ST_Box。`);
  return Object.freeze({
    document: value.document,
    pageRef: value.pageRef,
    boundary: value.boundary.trim(),
    ...(value.clip ? { clip: (value.clip as string).trim() } : {})
  });
}

/**
 * @param value - Candidate group.
 * @param index - Position.
 * @returns Checked group.
 */
function readGroup(value: unknown, index: number): OFDSealPlacementGroup {
  const where = `第 ${index + 1} 组`;
  check(isObject(value), `${where}不是对象。`);
  check(typeof value.id === "string" && value.id, `${where}缺少 id。`);
  check(typeof value.kind === "string" && kinds.has(value.kind), `${where}的 kind 无效。`);
  const size = value.size;
  check(
    isObject(size) &&
      typeof size.width === "number" &&
      size.width > 0 &&
      typeof size.height === "number" &&
      size.height > 0,
    `${where}的 size 无效。`
  );
  check(
    Array.isArray(value.stamps) && value.stamps.length > 0 && value.stamps.length <= 10_000,
    `${where}没有章位。`
  );
  const seal = value.seal;
  check(
    seal === undefined ||
      (isObject(seal) && typeof seal.source === "string" && typeof seal.id === "string"),
    `${where}的 seal 无效。`
  );
  const riding = value.riding;
  check(
    riding === undefined ||
      (isObject(riding) &&
        (riding.edge === "left" || riding.edge === "right") &&
        [riding.from, riding.to, riding.top].every(item => typeof item === "number")),
    `${where}的 riding 无效。`
  );
  check(
    value.pages === undefined ||
      (Array.isArray(value.pages) &&
        value.pages.every(item => Number.isInteger(item) && item >= 0)),
    `${where}的 pages 无效。`
  );
  check(
    value.pageRule === undefined || ["all", "odd", "even"].includes(value.pageRule as string),
    `${where}的 pageRule 无效。`
  );
  const anchor = value.anchor;
  check(
    anchor === undefined ||
      (isObject(anchor) &&
        (anchor.horizontal === "left" || anchor.horizontal === "right") &&
        (anchor.vertical === "top" || anchor.vertical === "bottom") &&
        typeof anchor.x === "number" &&
        typeof anchor.y === "number"),
    `${where}的 anchor 无效。`
  );
  return Object.freeze({
    id: value.id,
    kind: value.kind as OFDSealPlacementGroup["kind"],
    size: Object.freeze({ width: size.width, height: size.height }),
    stamps: Object.freeze(
      value.stamps.map((stamp, at) => readStamp(stamp, `${where}第 ${at + 1} 个章位`))
    ),
    ...(typeof value.role === "string" ? { role: value.role } : {}),
    ...(seal
      ? { seal: Object.freeze({ source: seal.source as string, id: seal.id as string }) }
      : {}),
    ...(riding
      ? {
          riding: Object.freeze({
            edge: riding.edge as "left" | "right",
            from: riding.from as number,
            to: riding.to as number,
            top: riding.top as number
          })
        }
      : {}),
    ...(value.pages ? { pages: Object.freeze([...(value.pages as number[])]) } : {}),
    ...(value.pageRule ? { pageRule: value.pageRule as "all" | "odd" | "even" } : {}),
    ...(anchor
      ? {
          anchor: Object.freeze({
            horizontal: anchor.horizontal as "left" | "right",
            vertical: anchor.vertical as "top" | "bottom",
            x: anchor.x as number,
            y: anchor.y as number
          })
        }
      : {}),
    ...(typeof value.signatureAreaId === "string" ? { signatureAreaId: value.signatureAreaId } : {})
  });
}

/**
 * Parses and checks placement data from a signing platform or a previous export.
 * @param text - JSON text.
 * @returns Checked, frozen placements; malformed data throws a Chinese explanation.
 */
export function parseOFDSealPlacements(text: string): OFDSealPlacements {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("章位数据无效：不是 JSON。");
  }

  check(
    isObject(value) && value.format === "quirekit.ofd.seal-placements",
    "格式名不是 quirekit.ofd.seal-placements。"
  );
  check(value.version === 1, `不支持第 ${String(value.version)} 版。`);
  check(value.unit === "mm", "单位必须是毫米（mm）。");
  const document = value.document;
  check(
    isObject(document) &&
      Number.isInteger(document.pageCount) &&
      (document.pageCount as number) > 0,
    "document.pageCount 无效。"
  );
  const groups = readOFDSealPlacementGroups(value.groups);
  return Object.freeze({
    format: "quirekit.ofd.seal-placements",
    version: 1,
    unit: "mm",
    document: Object.freeze({
      pageCount: document.pageCount as number,
      ...(typeof document.docId === "string" ? { docId: document.docId } : {}),
      ...(typeof document.fingerprint === "string" ? { fingerprint: document.fingerprint } : {})
    }),
    groups: Object.freeze(groups)
  });
}

/**
 * Checks a list of placement groups, as stored in placement data or an editor's private record.
 * @param value - Untrusted list.
 * @returns Checked, frozen groups; malformed data throws a Chinese explanation.
 */
export function readOFDSealPlacementGroups(value: unknown): readonly OFDSealPlacementGroup[] {
  check(Array.isArray(value) && value.length <= 1000, "groups 无效。");
  const groups = value.map(readGroup);
  check(new Set(groups.map(group => group.id)).size === groups.length, "组的 id 重复。");
  return Object.freeze(groups);
}

/**
 * Serializes placements as two-space indented JSON.
 * @param placements - Placements to exchange.
 * @returns JSON text that `parseOFDSealPlacements` reads back to an equal value.
 */
export function stringifyOFDSealPlacements(placements: OFDSealPlacements): string {
  return `${JSON.stringify(parseOFDSealPlacements(JSON.stringify(placements)), null, 2)}\n`;
}
