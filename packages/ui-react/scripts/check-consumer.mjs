import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { build } from "esbuild";

const require = createRequire(import.meta.url);
const run = promisify(execFile);
const workspace = mkdtempSync(join(tmpdir(), "quirekit-ui-react-"));
const dev = require("../package.json").devDependencies;
const versions = [
  { react: "18.0.0", "react-dom": "18.0.0", "@types/react": "18.3.27", "@types/react-dom": "18.3.7" },
  dev
];

/** @param name - Workspace package without the scope. @returns Local npm tarball dependency specification. */
async function pack(name) {
  await run("pnpm", ["--filter", "@quirekit/" + name, "pack", "--pack-destination", workspace]);
  const archive = readdirSync(workspace).find(file => file.startsWith("quirekit-" + name + "-") && file.endsWith(".tgz"));
  assert.ok(archive, "Missing consumer archive for " + name);
  return "file:../" + archive;
}

/**
 * @param project - Isolated consumer root.
 * @param versions - Matching React runtime and declaration versions.
 * @param packages - Archives built once for both consumers.
 * @returns A resolver with no monorepo patches or shared dependency resolution.
 */
async function install(project, versions, packages) {
  const manifest = {
    name: "quirekit-consumer", private: true, type: "module", packageManager: require("../../../package.json").packageManager,
    dependencies: {
      "@quirekit/ui-react": packages.ui,
      "@quirekit/text-diagram": packages.diagram,
      react: versions.react, "react-dom": versions["react-dom"]
    },
    devDependencies: { "@types/react": versions["@types/react"], "@types/react-dom": versions["@types/react-dom"] },
    pnpm: { overrides: { "@quirekit/html-sandbox": packages.sandbox } }
  };
  writeFileSync(join(project, "package.json"), JSON.stringify(manifest));
  await run("pnpm", ["install", "--ignore-scripts", "--prefer-offline", "--ignore-workspace", "--no-frozen-lockfile"], { cwd: project });
  const lock = readFileSync(join(project, "pnpm-lock.yaml"), "utf8");
  assert.doesNotMatch(lock, /patch_hash|@ark-ui\/vue|vue@|@quirekit\/ui['":@/]/);
  return createRequire(join(project, "package.json"));
}

/** @param project - Isolated consumer root. @returns Completion of all example checks with installed declarations and dependency checking enabled. */
async function typecheck(project) {
  cpSync("../../apps/design-react/examples", join(project, "examples"), { recursive: true });
  copyFileSync("examples/refs.tsx", join(project, "examples/refs.tsx"));
  writeFileSync(join(project, "tsconfig.json"), JSON.stringify({
    compilerOptions: { strict: true, noEmit: true, jsx: "react-jsx", moduleResolution: "bundler", module: "esnext",
      target: "ES2022", exactOptionalPropertyTypes: true, noUncheckedIndexedAccess: true },
    include: ["examples"]
  }));
  await run(process.execPath, [require.resolve("typescript/bin/tsc"), "-p", "tsconfig.json"], { cwd: project });
}

/** @param project - Isolated consumer root. @returns Static browser fixtures bundled against the installed package. */
async function fixtures(project) {
  const pages = ["main", "layers", "tasks", "refs"];
  const entries = pages.map(page => page + ".tsx");
  for (const file of ["document.ts", "entries.ts", ...entries, "task-service.ts", "layout.css"])
    copyFileSync("examples/" + file, join(project, file));
  const result = await build({
    absWorkingDir: project, entryPoints: entries, jsx: "automatic", bundle: true,
    alias: { "@quirekit/ui/shared": "@quirekit/ui-react" }, minify: true, outdir: "site", metafile: true
  });
  // Check resolved paths. The shared fixture import is recorded verbatim as well as its consumer alias.
  for (const path of Object.keys(result.metafile.inputs)) assert.doesNotMatch(path, /@ark-ui\/vue|\/vue\/|@quirekit\/ui\//);
  const assets = new Map();
  for (const page of pages) {
    const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/${page}.css">
      <body style="margin:0"><div id="${page === "main" ? "app" : "react"}"></div><script src="/${page}.js"></script></body>`;
    assets.set(page === "main" ? "/" : "/" + page + ".html", ["text/html", html]);
    for (const [ext, mime] of [["js", "text/javascript"], ["css", "text/css"]]) {
      const path = page + "." + ext;
      assets.set("/" + path, [mime, readFileSync(join(project, "site", path))]);
    }
  }
  return assets;
}

/** @param assets - Self-contained pages and bundles. @returns Completion of the installed-package browser regression. */
async function verifyBrowser(assets) {
  const server = createServer((request, response) => {
    const [mime, body] = assets.get(request.url) ?? [];
    if (!body) { response.writeHead(request.url === "/favicon.ico" ? 204 : 404).end(); return; }
    response.writeHead(200, { "Content-Type": mime + "; charset=utf-8" }).end(body);
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    const { stdout } = await run("pnpm", ["exec", "playwright", "test", "--workers=2", "--reporter=list"],
      { env: { ...process.env, QK_UI_CONSUMER_URL: url } });
    console.log(stdout);
  } finally {
    server.close();
  }
}

try {
  const packages = { ui: await pack("ui-react"), diagram: await pack("text-diagram"), sandbox: await pack("html-sandbox") };
  for (const version of versions) {
    const project = mkdtempSync(join(workspace, "consumer-"));
    console.log("Testing installed @quirekit/ui-react with React " + version.react);
    const installed = await install(project, version, packages);
    const React = installed("react");
    assert.equal(installed("react/package.json").version, version.react);
    assert.equal(installed("react-dom/package.json").version, version["react-dom"]);
    await typecheck(project);
    const { QuireButton } = installed("@quirekit/ui-react");
    assert.match(installed("react-dom/server").renderToString(React.createElement(QuireButton, { busy: true })), /aria-busy="true"/);
    await verifyBrowser(await fixtures(project));
  }
} catch (error) {
  console.error(error.stdout ?? "", error.stderr ?? "");
  throw error;
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
