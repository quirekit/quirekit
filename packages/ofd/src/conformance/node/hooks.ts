import { openOFDSource } from "../../preservation";
import { findOFDTextInkOverflows, readOFDScene } from "../../scene";
import { inspectOFDConformance, type OFDPartInspection } from "../package/inspect";
import type { StandardSchemaSet } from "../schema/set";
import type { ConformanceReport } from "../types";
import { describeConformanceIssues, unexpectedConformanceIssues } from "../unexpected";
import { loadCachedStandardSchemas, schemaCacheDirectory } from "./cache";

/** Environment variable that disables the hooks when set to `0`. */
const switchVariable = "QUIREKIT_OFD_CONFORMANCE";
/** Environment variable that disables the ink check when set to `0`, shared with the core's ink hook. */
const inkVariable = "QUIREKIT_OFD_INK";
/** Environment flag that keeps the missing-cache warning to once per worker. */
const warnedVariable = "QUIREKIT_OFD_CONFORMANCE_WARNED";

/** Writer document class whose `save()` resolves to package bytes. */
interface WriterClass {
  /** Shared prototype holding `save`. */
  readonly prototype: { save(...args: never[]): Promise<Uint8Array> };
}

/** The parts of a preservation revision the hooks use. */
interface SourceRevision {
  /** Serializes the revision. */
  save(): Uint8Array;
  /** Whether the revision differs from the opened package. */
  readonly modified: boolean;
}

/** Preservation source class whose revisions derive from one opened package. */
interface SourceClass {
  /** Shared prototype holding the revision methods. */
  readonly prototype: SourceRevision;
}

/** Classes whose saves are checked. */
export interface ConformanceHookTargets {
  /** Writer `OFDDocument` class, as the test code imports it. */
  readonly writer?: WriterClass;
  /** Preservation `OFDSourceDocument` class, as the test code imports it. */
  readonly source?: SourceClass;
  /** Whether writer output is also checked for text ink outside each text object's Boundary. */
  readonly ink?: boolean;
  /** Test framework hook that runs after every test, such as Vitest's `afterEach`. */
  readonly afterEach: (callback: () => void) => void;
}

/** Revision methods that return a new source derived from the receiver. */
const derivingMethods = ["apply", "withBoundaries", "releaseArchive"] as const;

/** Part results kept before the shared cache is cleared. */
const partCacheLimit = 4000;

/**
 * Checks every package a test suite saves and fails the test that introduced a deviation.
 *
 * Writer output must contain only tracked deviations. A preservation revision is
 * checked just as strictly and compared with the package it was opened from, so
 * deviations the input already had are not blamed on the edit. The hooks do nothing when
 * `QUIREKIT_OFD_CONFORMANCE=0` or when the standard schemas are not installed,
 * in which case they warn once per worker.
 *
 * @param targets - Classes to wrap and the per-test hook registrar.
 */
export function installConformanceSaveHooks(targets: ConformanceHookTargets): void {
  const schemas = process.env[switchVariable] === "0" ? undefined : cachedSchemasOrWarn();
  const ink = targets.ink === true && process.env[inkVariable] !== "0";

  if (!schemas && !ink) {
    return;
  }

  const failures: string[] = [];
  targets.afterEach(() => {
    if (failures.length === 0) {
      return;
    }
    const message = failures.splice(0).join("\n\n");
    throw new Error(
      "保存结果没有通过输出检查（标准偏离见 packages/ofd/src/conformance/known-deviations.ts，" +
        `墨迹越界见 reader-compatibility.zh-CN.md 4d 节）：\n${message}`
    );
  });

  if (targets.writer) {
    wrapWriter(targets.writer, schemas, ink, failures);
  }
  if (targets.source && schemas) {
    wrapSource(targets.source, schemas, failures);
  }
}

/**
 * Loads the cached standard schemas, warning once per worker when they are missing.
 *
 * @returns Compiled schemas, or undefined when the cache is absent.
 */
function cachedSchemasOrWarn(): StandardSchemaSet | undefined {
  const schemas = loadCachedStandardSchemas();
  if (!schemas && process.env[warnedVariable] !== "1") {
    process.env[warnedVariable] = "1";
    console.warn(
      `跳过保存结果的 OFD 标准符合性检查：${schemaCacheDirectory()} 下没有附录 A 的 XSD；` +
        "运行 node packages/ofd/scripts/ofd-conformance.mjs install-schemas 安装。"
    );
  }
  return schemas;
}

/**
 * Wraps the writer's `save` to check each produced package.
 *
 * @param writer - Writer class.
 * @param schemas - Compiled appendix schemas, or undefined to skip the standard check.
 * @param ink - Whether to check that text ink stays inside each text object's Boundary.
 * @param failures - Failure sink drained after each test.
 */
function wrapWriter(
  writer: WriterClass,
  schemas: StandardSchemaSet | undefined,
  ink: boolean,
  failures: string[]
): void {
  const save = writer.prototype.save;
  writer.prototype.save = async function checkedSave(
    this: unknown,
    ...args: never[]
  ): Promise<Uint8Array> {
    const bytes = await save.apply(this, args);
    const issues = schemas
      ? unexpectedConformanceIssues(inspectOFDConformance(bytes, schemas))
      : [];

    if (issues.length > 0) {
      failures.push(`写出器 OFDDocument.save：\n${describeConformanceIssues(issues)}`);
    }
    // Only embedded fonts carry glyph extents; text in logical fonts is skipped by the check itself.
    const overflows = ink ? findOFDTextInkOverflows(readOFDScene(openOFDSource(bytes))) : [];

    if (overflows.length > 0) {
      failures.push(
        `写出器 OFDDocument.save，文字墨迹越出 Boundary：\n${overflows
          .map(
            item =>
              `第 ${item.page + 1} 页 ${item.key}「${item.text.slice(0, 20)}」越出 ${JSON.stringify(item.overflow)} 毫米`
          )
          .join("\n")}`
      );
    }
    return bytes;
  };
}

/**
 * Wraps preservation revisions so each saved revision is checked as strictly as writer output.
 *
 * The saved package and the package the revision was opened from are both
 * checked in full (structure, clauses and consistency); only issues the input
 * did not already have are blamed on the edit. The input's report is computed
 * once per opened package.
 *
 * @param source - Preservation source class.
 * @param schemas - Compiled appendix schemas.
 * @param failures - Failure sink drained after each test.
 */
function wrapSource(source: SourceClass, schemas: StandardSchemaSet, failures: string[]): void {
  const prototype = source.prototype as SourceClass["prototype"] & Record<string, unknown>;
  const save = prototype.save;
  const origins = new WeakMap<object, SourceRevision>();
  const reports = new WeakMap<object, ConformanceReport>();
  // Tests reopen the same fixtures many times, so part results are shared across every revision in the worker.
  const cache = new Map<string, OFDPartInspection>();
  const originOf = (revision: SourceRevision): SourceRevision | undefined =>
    origins.get(revision) ?? (revision.modified ? undefined : revision);

  for (const name of derivingMethods) {
    const method = prototype[name];
    if (typeof method !== "function") {
      continue;
    }
    prototype[name] = function derive(this: SourceRevision, ...args: unknown[]): unknown {
      const result: unknown = method.apply(this, args);
      const origin = originOf(this);

      if (origin && typeof result === "object" && result !== null) {
        origins.set(result, origin);
      }
      return result;
    };
  }

  prototype.save = function checkedSave(this: SourceRevision): Uint8Array {
    const bytes = save.call(this);
    const origin = this.modified ? origins.get(this) : undefined;

    if (!origin) {
      return bytes;
    }
    if (cache.size > partCacheLimit) {
      cache.clear();
    }

    let input = reports.get(origin);

    if (!input) {
      input = inspectOFDConformance(save.call(origin), schemas, cache);
      reports.set(origin, input);
    }

    const issues = unexpectedConformanceIssues(inspectOFDConformance(bytes, schemas, cache), input);

    if (issues.length > 0) {
      failures.push(`保真层 OFDSourceDocument.save：\n${describeConformanceIssues(issues)}`);
    }
    return bytes;
  };
}
