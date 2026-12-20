import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createMemorySecretStore, createStorage } from "@quirekit/storage";
import { storageContractCases } from "@quirekit/storage/testing";
import { Window } from "happy-dom";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { webdavStorage } from "./index.js";

const port = 18089;
const parseXml = (text: string): Document => new (new Window().DOMParser)().parseFromString(text, "application/xml") as unknown as Document;

// Runs against the Apache shipped with macOS: QUIREKIT_STORAGE_APACHE=1 pnpm --filter @quirekit/storage-webdav test
describe.runIf(process.env["QUIREKIT_STORAGE_APACHE"] === "1")("Apache mod_dav", () => {
  const root = mkdtempSync(join(tmpdir(), "quirekit-dav-"));
  let server: ReturnType<typeof spawn>;
  let cases = 0;

  beforeAll(async () => {
    const modules = ["mpm_prefork", "unixd", "authz_core", "auth_basic", "authn_core", "authn_file", "authz_user", "dav", "dav_fs"];
    mkdirSync(join(root, "files"));
    spawnSync("/usr/sbin/htpasswd", ["-bc", join(root, "users"), "me", "test-only"]);
    writeFileSync(join(root, "httpd.conf"), [
      ...modules.map(name => `LoadModule ${name}_module /usr/libexec/apache2/mod_${name}.so`),
      `Listen 127.0.0.1:${port}`, "ServerName localhost", "KeepAlive Off", `PidFile "${root}/pid"`, `ErrorLog "${root}/error.log"`,
      `DavLockDB "${root}/locks"`, `DocumentRoot "${root}/files"`, `<Directory "${root}/files">`, "Dav On", "AuthType Basic",
      "AuthName test", `AuthUserFile "${root}/users"`, "Require valid-user", "</Directory>"
    ].join("\n"));
    // Apache signals its whole process group when it stops, so it needs a group of its own.
    server = spawn("/usr/sbin/httpd", ["-D", "FOREGROUND", "-f", join(root, "httpd.conf")], { detached: true });
    for (let attempt = 0; attempt < 50; attempt += 1) {
      if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) return;
      await new Promise(resolve => { setTimeout(resolve, 100); });
    }
    throw new Error("Apache did not start");
  });
  afterAll(() => {
    server.kill();
    rmSync(root, { recursive: true, force: true });
  });

  for (const contract of storageContractCases) {
    it(contract.name, async () => {
      const directory = `case ${++cases}`;
      const folder = join(root, "files", directory);
      mkdirSync(folder);
      const secrets = createMemorySecretStore();
      await secrets.set("dav", "password", "test-only");
      const registry = createStorage({ plugins: [webdavStorage({ parseXml })], secrets });
      const values = { url: `http://127.0.0.1:${port}/${directory}/`, authentication: "password", username: "me" };
      const record = await registry.test({ id: "dav", plugin: "webdav", label: "", values });
      // Apache compares versions before it receives the content, so simultaneous writes may both pass.
      expect(record.verified).toEqual({ conditionalWrite: "checked", readOnly: false });
      await contract.run({
        connection: await registry.connect(record),
        changeElsewhere: async (path, content) => writeFileSync(join(folder, path), content),
        removeElsewhere: async path => rmSync(join(folder, path))
      });
    });
  }
});
