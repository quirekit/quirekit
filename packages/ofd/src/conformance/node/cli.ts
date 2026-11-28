import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { inspectOFDConformance } from "../package/inspect";
import { inspectXmlPartConformance } from "../package/part";
import { formatConformanceReport } from "../report/format";
import { unexpectedConformanceIssues } from "../unexpected";
import {
  installStandardSchemas,
  loadCachedStandardSchemas,
  schemaCacheDirectory,
  schemaDirectoryVariable
} from "./cache";

const usage = `用法：
  node packages/ofd/scripts/ofd-conformance.mjs install-schemas [--from <目录>]
      把 GB/T 33190-2016 附录 A 的 XSD 装进本机缓存（${schemaDirectoryVariable} 可改位置）。
      不带 --from 时从固定提交下载第三方转录本并还原其扩展；带 --from 时使用本地副本。
  node packages/ofd/scripts/ofd-conformance.mjs <文件.ofd|部件.xml>... [--json] [--locations <n>] [--allow-known]
      输出符合性报告（部件、位置、问题）；有偏离时退出码为 1，缺少标准 XSD 时为 2。
      --allow-known：已登记的偏离（known-deviations.ts）不影响退出码，只有新偏离返回 1。
      .xml 按根元素选用附录 Schema 只做结构校验；条款规则需要整个包，只对 .ofd 运行。`;

/**
 * Runs the conformance command line.
 *
 * @param args - Arguments after the script path.
 * @returns Process exit code.
 */
export async function runConformanceCli(args: readonly string[]): Promise<number> {
  if (args.length === 0 || args.includes("--help")) {
    process.stdout.write(`${usage}\n`);
    return args.length === 0 ? 2 : 0;
  }
  if (args[0] === "install-schemas") {
    const from = valueOf(args, "--from");
    const directory = await installStandardSchemas(from);
    process.stdout.write(`已安装并核对 13 个标准 XSD：${directory}\n`);
    return 0;
  }

  const schemas = loadCachedStandardSchemas();

  if (!schemas) {
    process.stderr.write(`未找到标准 XSD（${schemaCacheDirectory()}）。先运行 install-schemas。\n`);
    return 2;
  }

  const locations = Number(valueOf(args, "--locations") ?? "5");
  const files = args.filter(
    (arg, index) => !arg.startsWith("--") && args[index - 1] !== "--locations"
  );
  let failed = false;

  for (const file of files) {
    const report = file.toLowerCase().endsWith(".xml")
      ? inspectXmlPartConformance(readFileSync(file, "utf8"), basename(file), schemas)
      : inspectOFDConformance(new Uint8Array(readFileSync(file)), schemas);
    const blocking = args.includes("--allow-known")
      ? unexpectedConformanceIssues(report)
      : report.issues;
    failed ||= blocking.length > 0;
    process.stdout.write(
      args.includes("--json")
        ? `${JSON.stringify({ file, ...report }, undefined, 2)}\n`
        : `${formatConformanceReport(report, { title: basename(file), locations })}\n`
    );
  }
  return failed ? 1 : 0;
}

/**
 * Reads the value following a flag.
 *
 * @param args - Command-line arguments.
 * @param flag - Flag name.
 * @returns The following argument, or undefined when the flag is absent.
 */
function valueOf(args: readonly string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index < 0 ? undefined : args[index + 1];
}
