import { attributeValue } from "../xml/query";
import {
  directoryOf,
  documentOf,
  reportClause,
  resolveLocation,
  type ClauseContext
} from "./context";

/**
 * Checks that every `ST_Loc` names an entry inside the package.
 *
 * Locations resolve against the directory of the part that holds them, except
 * that data files listed in a resource file resolve against its `BaseLoc`
 * (table 18), and signature references must be absolute (table 68). A location
 * that only resolves against the document directory is reported separately,
 * because readers that follow the part-relative rule will not find it.
 *
 * @param context - Clause context.
 */
export function checkLocations(context: ClauseContext): void {
  for (const value of context.values) {
    if (value.type !== "ST_Loc") {
      continue;
    }

    const location = value.value.trim();

    if (location === "") {
      reportClause(context, value, "loc-empty", value.context, "7.3 表 2 ST_Loc", "路径为空");
      continue;
    }
    if (
      value.element.local === "Reference" &&
      value.attribute === "FileRef" &&
      !location.startsWith("/")
    ) {
      reportClause(
        context,
        value,
        "loc-absolute",
        value.context,
        "18.2.2 表 68",
        `签名保护的文件 "${location}" 应使用绝对路径`
      );
    }

    const root = value.ancestors[0] ?? value.element;
    // BaseLoc names a directory that may legitimately hold no data files yet.
    if (value.element === root && root.local === "Res" && value.attribute === "BaseLoc") {
      continue;
    }

    const resourceBase =
      root.local === "Res" && !(value.element === root && value.attribute === "BaseLoc")
        ? attributeValue(root, "BaseLoc")
        : undefined;
    const partDirectory = directoryOf(value.part);
    const base =
      resourceBase === undefined
        ? partDirectory
        : (resolveLocation(partDirectory, resourceBase) ?? partDirectory);
    const target = resolveLocation(base, location);

    if (target !== undefined && context.entries.has(target)) {
      continue;
    }
    if (
      target !== undefined &&
      [...context.entries.keys()].some(path => path.startsWith(`${target}/`))
    ) {
      continue;
    }

    const document = documentOf(context.documents, value.part);
    const fallback = document === undefined ? undefined : resolveLocation(document, location);

    if (fallback !== undefined && context.entries.has(fallback)) {
      reportClause(
        context,
        value,
        "loc-base",
        value.context,
        "7.3 表 2 ST_Loc",
        `"${location}" 只有相对文档目录才能找到（${fallback}），相对所在文件应为 ${target ?? "（越过包根）"}`
      );
    } else {
      reportClause(
        context,
        value,
        "loc-missing",
        value.context,
        "7.3 表 2 ST_Loc",
        `"${location}" 指向的包内文件不存在（${target ?? "越过包根"}）`
      );
    }
  }
}
