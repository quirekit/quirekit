// Cross-checks a saved OFD package against an independent implementation: OFDRW 2.3.9, through the repository's
// tooling/ofd-verifier, reads every page, and each page's text objects must carry exactly the text this package reads.
// A literal escape, a dropped object or a mismatched TextCode shows up as a difference. Navigation is compared too:
// bookmarks, the outline and every drawing's click action, with destination pages as page indexes, against the package
// XML and, with --plan, against the `navigation` of the export plan that produced the file.
// Usage, after building this package:
//   node packages/ofd/scripts/ofdrw-cross-check.mjs [--download] [--plan navigation.json] <file.ofd> [...]
// Manual only. It needs Java, Maven and org.ofdrw:ofdrw-reader:2.3.9 in the local Maven repository; without them it
// skips with a hint, and only --download lets Maven fetch the artifact from Maven Central.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { strFromU8, unzipSync } from "fflate";
import { openOFDSource } from "../dist/preservation/index.mjs";

const verifier = fileURLToPath(new URL("../../../tooling/ofd-verifier/pom.xml", import.meta.url));
const args = process.argv.slice(2);
const download = args.includes("--download");
const planAt = args.indexOf("--plan");
const plan = planAt >= 0 ? JSON.parse(readFileSync(args[planAt + 1], "utf8")) : undefined;

const files = args.filter(
  (value, index) =>
    value !== "--download" && (planAt < 0 || (index !== planAt && index !== planAt + 1))
);

if (spawnSync("mvn", ["-v"], { stdio: "ignore" }).status !== 0) {
  console.log("跳过：本机没有 Maven（mvn）。安装 Java 与 Maven 后再运行。");
  process.exit(0);
}
if (!download && !existsSync(join(homedir(), ".m2/repository/org/ofdrw/ofdrw-reader/2.3.9"))) {
  console.log(
    "跳过：本地 Maven 仓库没有 org.ofdrw:ofdrw-reader:2.3.9。加 --download 允许联网下载。"
  );
  process.exit(0);
}

/**
 * Reads the OFDRW manifest of one package.
 * @param file - Absolute or relative OFD path.
 * @returns Parsed manifest.
 */
function ofdrwManifest(file) {
  const output = execFileSync(
    "mvn",
    ["-q", "-B", ...(download ? [] : ["-o"]), "-f", verifier, `-Dexec.args=${file}`, "exec:java"],
    { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }
  );
  return JSON.parse(output.slice(output.indexOf("{")));
}

/**
 * Lists the differences between OFDRW's reading and this package's reading of every page's text.
 * @param file - OFD path.
 * @returns Human-readable differences; empty when both agree.
 */
function compare(file) {
  const problems = [];
  let manifest;
  let source;

  try {
    manifest = ofdrwManifest(file);
  } catch (error) {
    // OFDRW's own parse failure is the diagnostic: the file did not open in an independent reader.
    problems.push(
      `OFDRW 无法读取：${String(error.stderr || error.stdout || error.message)
        .trim()
        .split("\n")
        .slice(-8)
        .join("\n")}`
    );
  }
  try {
    source = openOFDSource(readFileSync(file));
  } catch (error) {
    problems.push(`本库无法读取：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!manifest || !source) {
    return problems;
  }
  if (manifest.pageCount !== source.pages.length) {
    problems.push(`页数：OFDRW ${manifest.pageCount}，本库 ${source.pages.length}`);
  }

  manifest.pages.forEach((page, index) => {
    const ours = new Map(
      source.objects
        .filter(object => object.pagePath === source.pages[index]?.path && object.text)
        .map(object => [object.id, object.text.codes.map(code => code.text)])
    );
    for (const object of page.textObjects) {
      const texts = object.textCodes.map(code => code.text);
      const expected = ours.get(object.id);
      ours.delete(object.id);

      if (!expected) {
        problems.push(`第 ${index + 1} 页对象 ${object.id}：本库未读到`);
      } else if (JSON.stringify(texts) !== JSON.stringify(expected)) {
        problems.push(
          `第 ${index + 1} 页对象 ${object.id}：OFDRW ${JSON.stringify(texts)}，本库 ${JSON.stringify(expected)}`
        );
      }
      if (texts.some(text => /\\[\da-f]{4}/iu.test(text))) {
        problems.push(`第 ${index + 1} 页对象 ${object.id}：含字面转义 ${JSON.stringify(texts)}`);
      }
    }
    for (const id of ours.keys()) {
      problems.push(`第 ${index + 1} 页对象 ${id}：OFDRW 未读到`);
    }
  });
  problems.push(...compareNavigation(manifest, readFileSync(file)));
  return problems;
}

/**
 * Reads navigation from the package XML: bookmark and outline destinations of the first document, and each page's
 * click actions in page order.
 * @param data - OFD package.
 * @returns Navigation with destination pages as zero-based indexes.
 */
function packageNavigation(data) {
  const entries = unzipSync(data);
  const text = path => entries[path] && strFromU8(entries[path]);
  const ofd = text("OFD.xml");
  const documentPath = /<(?:\w+:)?DocRoot>\s*\/?([^<\s]+)\s*</u.exec(ofd)?.[1];
  const document = text(documentPath);
  const directory = documentPath.slice(0, documentPath.lastIndexOf("/") + 1);
  const pages = [...document.matchAll(/<(?:\w+:)?Page\s+ID="(\d+)"\s+BaseLoc="([^"]+)"/gu)].map(
    match => ({ id: match[1], path: directory + match[2] })
  );
  const index = new Map(pages.map((page, at) => [page.id, at]));
  const dest = xml => {
    const match = /<(?:\w+:)?Dest\b[^>]*PageID="(\d+)"/u.exec(xml);
    return match ? (index.get(match[1]) ?? null) : null;
  };
  const bookmarks = [
    ...document.matchAll(/<(?:\w+:)?Bookmark\s+Name="([^"]*)">([\s\S]*?)<\/(?:\w+:)?Bookmark>/gu)
  ].map(match => ({ name: unescape(match[1]), pageIndex: dest(match[2]) }));
  const outlines = [];
  let depth = -1;

  for (const match of document.matchAll(
    /<(?:\w+:)?OutlineElem\b[^>]*Title="([^"]*)"[^>]*?(\/?)>|<\/(?:\w+:)?OutlineElem>|<(?:\w+:)?Dest\b[^>]*\/>/gu
  )) {
    if (match[0].startsWith("</")) {
      depth--;
    } else if (match[1] !== undefined) {
      depth++;
      outlines.push({ title: unescape(match[1]), depth, targetPageIndex: null });
      if (match[2]) {
        depth--;
      }
    } else if (
      outlines.length &&
      depth >= 0 &&
      outlines.at(-1).targetPageIndex === null &&
      /<(?:\w+:)?Outlines>/u.test(document)
    ) {
      outlines.at(-1).targetPageIndex = dest(match[0]);
    }
  }

  const links = pages.flatMap((page, pageIndex) =>
    [
      ...(text(page.path) ?? "").matchAll(/<(?:\w+:)?Action\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Action>/gu)
    ].map(match => ({ pageIndex, ...actionOf(match[1], dest) }))
  );
  return { bookmarks, outlines, links };
}

/**
 * @param xml - Action content.
 * @param dest - Destination page reader.
 * @returns Its kind and target.
 */
function actionOf(xml, dest) {
  if (/<(?:\w+:)?Goto>/u.test(xml)) {
    return /<(?:\w+:)?Dest\b/u.test(xml)
      ? { kind: "goto", targetPageIndex: dest(xml) }
      : { kind: "goto-bookmark" };
  }
  const uri = /<(?:\w+:)?URI\b[^>]*URI="([^"]*)"/u.exec(xml);
  return uri
    ? { kind: "uri", uri: unescape(uri[1]) }
    : { kind: /<(?:\w+:)?GotoA\b/u.test(xml) ? "goto-attachment" : "other" };
}

/**
 * @param value - Attribute text.
 * @returns Text with the five XML entities decoded.
 */
function unescape(value) {
  return value.replace(
    /&(lt|gt|quot|apos|amp);/gu,
    (_, name) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[name]
  );
}

/**
 * Compares OFDRW's navigation with the package XML and, when given, with the export plan.
 * @param manifest - OFDRW manifest.
 * @param data - OFD package.
 * @returns Differences.
 */
function compareNavigation(manifest, data) {
  const problems = [];
  const ours = packageNavigation(data);
  const key = entry => JSON.stringify(entry);
  const pick = (list, fields) =>
    list.map(entry => Object.fromEntries(fields.map(field => [field, entry[field] ?? null])));
  const same = (what, left, right) => {
    if (key(left) !== key(right)) {
      problems.push(`${what}：OFDRW ${key(left).slice(0, 400)}，对照 ${key(right).slice(0, 400)}`);
    }
  };
  same(
    "书签",
    pick(manifest.bookmarks ?? [], ["name", "pageIndex"]),
    pick(ours.bookmarks, ["name", "pageIndex"])
  );
  same(
    "大纲",
    pick(manifest.outlines ?? [], ["title", "depth", "targetPageIndex"]),
    pick(ours.outlines, ["title", "depth", "targetPageIndex"])
  );
  same(
    "链接",
    pick(manifest.links ?? [], ["pageIndex", "kind", "targetPageIndex", "uri"]),
    pick(ours.links, ["pageIndex", "kind", "targetPageIndex", "uri"])
  );

  for (const link of manifest.links ?? []) {
    if (link.region) {
      problems.push(`第 ${link.pageIndex + 1} 页对象 ${link.objectId}：动作带 Region`);
    }
    if (link.kind === "goto" && link.targetPageIndex === null) {
      problems.push(`第 ${link.pageIndex + 1} 页对象 ${link.objectId}：跳转目标页不存在`);
    }
  }
  if (plan) {
    // Each planned link piece is written as one or more text objects; compare the distinct page/target pairs.
    const distinct = list => [...new Set(list.map(key))].sort();
    const planned = (plan.links ?? []).map(link => ({
      pageIndex: link.pageIndex,
      ...(link.target.kind === "uri"
        ? { kind: "uri", targetPageIndex: null, uri: link.target.uri }
        : { kind: "goto", targetPageIndex: link.target.point.pageIndex, uri: null })
    }));
    const written = pick(manifest.links ?? [], ["pageIndex", "kind", "targetPageIndex", "uri"]).map(
      link => (link.kind === "uri" ? link : { ...link, uri: null })
    );
    // The renderer percent-encodes blanks, controls and non-ASCII characters and keeps existing escapes.
    const plannedUris = planned.map(link =>
      link.kind === "uri"
        ? { ...link, uri: link.uri.trim().replace(/[^\u0021-\u007E]/gu, encodeURIComponent) }
        : link
    );
    same("链接（与导出计划）", distinct(written), distinct(plannedUris));
    same(
      "书签（与导出计划）",
      pick(manifest.bookmarks ?? [], ["name", "pageIndex"]),
      (plan.bookmarks ?? []).map(bookmark => ({
        name: bookmark.name,
        pageIndex: bookmark.point.pageIndex
      }))
    );
    const flatten = (list, depth = 0) =>
      list.flatMap(entry => [
        { title: entry.title, depth, targetPageIndex: entry.point.pageIndex },
        ...flatten(entry.children ?? [], depth + 1)
      ]);
    same(
      "大纲（与导出计划）",
      pick(manifest.outlines ?? [], ["title", "depth", "targetPageIndex"]),
      flatten(plan.outlines ?? [])
    );
  }
  return problems;
}

let failed = false;
for (const file of files) {
  const problems = compare(file);
  failed ||= problems.length > 0;
  console.log(
    problems.length
      ? `${file}：${problems.length} 处不一致\n${problems.slice(0, 50).join("\n")}`
      : `${file}：OFDRW 与本库读到的文字及导航一致`
  );
}
if (!files.length) {
  console.error(
    "用法：node packages/ofd/scripts/ofdrw-cross-check.mjs [--download] [--plan navigation.json] <file.ofd> [...]"
  );
  failed = true;
}
process.exitCode = failed ? 1 : 0;
