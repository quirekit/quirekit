import { readFileSync } from "node:fs";
import { defineConfig } from "tsdown";
import { lineDate } from "../../scripts/release/line.mjs";

const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const { version } = read("./package.json") as { version: string };
const record = read("./release-line.json") as { line: string; since: string };

/** The first release date of the version's major.minor line bounds which releases a key's update window covers. */
export default defineConfig({
  entry: { index: "src/index.ts", "issue/index": "src/issue/index.ts", "cli/oem": "src/cli/oem/bin.ts" },
  format: "esm",
  fixedExtension: true,
  dts: true,
  clean: true,
  outDir: "dist",
  define: { __QUIREKIT_LINE_DATE__: JSON.stringify(lineDate(version, record, new Date().toISOString().slice(0, 10))) }
});
