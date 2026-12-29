import type { XsdTypedValue } from "../xsd/types";
import { attributeValue } from "../xml/query";
import { documentOf, reportClause, type ClauseContext } from "./context";

/** Declaration kinds an `ST_RefID` may point to, keyed by `Element@Attribute` or `@Attribute`. */
const referenceKinds: Readonly<Record<string, readonly string[]>> = {
  "TextObject@Font": ["Font"],
  "Text@Font": ["Font"],
  "ImageObject@ResourceID": ["MultiMedia"],
  "ImageObject@Substitution": ["MultiMedia"],
  "ImageObject@ImageMask": ["MultiMedia"],
  "CompositeObject@ResourceID": ["CompositeGraphicUnit"],
  "Template@TemplateID": ["TemplatePage"],
  "@DrawParam": ["DrawParam"],
  "DrawParam@Relative": ["DrawParam"],
  "@ColorSpace": ["ColorSpace"],
  "DefaultCS#text": ["ColorSpace"],
  "Dest@PageID": ["Page"],
  "Page@PageID": ["Page"],
  "StampAnnot@PageRef": ["Page"],
  "Sound@ResourceID": ["MultiMedia"],
  "Movie@ResourceID": ["MultiMedia"],
  "CompositeGraphicUnit@Thumbnail": ["MultiMedia"],
  "CompositeGraphicUnit@Substitution": ["MultiMedia"],
  "CellContent@Thumbnail": ["MultiMedia"]
};

/** One identifier declaration inside a document. */
interface Declaration {
  /** Local name of the declaring element. */
  readonly kind: string;
  /** Value carrying the declaration. */
  readonly value: XsdTypedValue;
}

/**
 * Checks identifier uniqueness, `MaxUnitID` and reference resolution.
 *
 * `ST_ID` must be unique within its document and `MaxUnitID` is the largest
 * identifier used (table 2, table 6); `ST_RefID` must name an identifier
 * declared in the same document, of the kind its attribute refers to. `xs:IDREF`
 * resolves against `xs:ID` across the package because `GotoA@AttachID` points
 * into the attachment list.
 *
 * @param context - Clause context.
 */
export function checkIdentifiers(context: ClauseContext): void {
  const byDocument = new Map<string, Map<string, Declaration>>();
  const maxUnitIds = new Map<string, XsdTypedValue>();
  const packageIds = new Set<string>();

  // Phase 1: index declarations per document; references resolve only after every part is read.
  for (const value of context.values) {
    if (value.builtin === "ID") {
      packageIds.add(value.value.trim());
    }

    const document = documentOf(context.documents, value.part);

    if (document === undefined) {
      continue;
    }
    if (value.element.local === "MaxUnitID") {
      maxUnitIds.set(document, value);
    }
    if (value.type !== "ST_ID" || value.attribute !== "ID") {
      continue;
    }

    const ids = byDocument.get(document) ?? new Map<string, Declaration>();
    byDocument.set(document, ids);
    const id = String(Number(value.value.trim()));
    const previous = ids.get(id);

    if (previous) {
      reportClause(
        context,
        value,
        "id-duplicate",
        value.context,
        "7.3 表 2 ST_ID",
        `标识 ${id} 与 ${previous.value.part} ${previous.value.path} 重复，ST_ID 应在文档内唯一`
      );
    } else {
      ids.set(id, { kind: value.element.local, value });
    }
  }

  // Phase 2: MaxUnitID must cover every declared identifier.
  for (const [document, ids] of byDocument) {
    const max = Math.max(0, ...[...ids.keys()].map(Number));
    const declared = maxUnitIds.get(document);
    if (declared && Number(declared.value.trim()) < max) {
      reportClause(
        context,
        declared,
        "max-unit-id",
        "CommonData/MaxUnitID",
        "7.5 表 6 MaxUnitID",
        `MaxUnitID 为 ${declared.value.trim()}，小于文档内最大标识 ${max}`
      );
    }
  }

  // Phase 3: resolve references.
  for (const value of context.values) {
    if (value.builtin === "IDREF" && !packageIds.has(value.value.trim())) {
      reportClause(
        context,
        value,
        "idref-unresolved",
        value.context,
        "Definitions.xsd、14.3 表 55",
        `xs:IDREF "${value.value.trim()}" 在包内没有对应的 xs:ID`
      );
    }
    if (value.type !== "ST_RefID") {
      continue;
    }

    const document = documentOf(context.documents, value.part);
    const declaration =
      document === undefined
        ? undefined
        : byDocument.get(document)?.get(String(Number(value.value.trim())));
    const key = value.attribute
      ? `${value.element.local}@${value.attribute}`
      : `${value.element.local}#text`;

    if (!declaration) {
      reportClause(
        context,
        value,
        "refid-unresolved",
        value.context,
        "7.3 表 2 ST_RefID",
        `引用的标识 ${value.value.trim()} 未在文档内定义`
      );
      continue;
    }

    const kinds =
      referenceKinds[key] ?? (value.attribute ? referenceKinds[`@${value.attribute}`] : undefined);

    if (declaration.kind === "MultiMedia" && kinds?.includes("MultiMedia")) {
      const expected = value.element.local === "Sound" ? "Audio" : value.element.local === "Movie" ? "Video" : "Image";
      const actual = attributeValue(declaration.value.element, "Type");
      if (actual !== expected) reportClause(context, value, "media-type", value.context, "7.9 表 19",
        `引用的多媒体 ${value.value.trim()} 为 ${actual ?? "未声明"}，应为 ${expected}`);
    }
    if (kinds && !kinds.includes(declaration.kind)) {
      reportClause(
        context,
        value,
        "refid-kind",
        value.context,
        "7.3 表 2 ST_RefID",
        `引用的标识 ${value.value.trim()} 是 ${declaration.kind}，应为 ${kinds.join("/")}`
      );
    }
  }
}
