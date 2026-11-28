import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** @param dir - Directory. @returns Production TypeScript files under it; tests and test fixtures may build Word editors. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "testing" || name === "test-support" ? [] : sources(path);
    return name.endsWith(".ts") && !name.endsWith(".test.ts") ? [path] : [];
  });
}

// The kernel and the service core know no Word feature: Classic rules reach them only through the host's runtime.
describe("collaboration boundary", () => {
  it("imports no Classic package", () => {
    const root = fileURLToPath(new URL(".", import.meta.url));
    const offenders = sources(root).filter((path) => /from\s+"@quirekit\/classic-/u.test(readFileSync(path, "utf8")));
    expect(offenders).toEqual([]);
  });
});
