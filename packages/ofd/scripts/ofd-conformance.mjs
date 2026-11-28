#!/usr/bin/env node
// Checks OFD packages against GB/T 33190-2016; run with --help for usage.
import { register } from "node:module";

register("./conformance-resolve-hooks.mjs", import.meta.url);
process.removeAllListeners("warning");
const { runConformanceCli } = await import("../src/conformance/node/cli.ts");
process.exitCode = await runConformanceCli(process.argv.slice(2));
