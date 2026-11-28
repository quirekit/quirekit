import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const execute = promisify(execFile);

/** Explicit opt-in local fixture; owns one isolated Unix-socket cluster and no user database. */
export class TemporaryPostgresCluster {
  private directory: string | null = null;
  private running = false;
  private readonly bin = process.env.QUIREKIT_POSTGRES_BIN ?? "/opt/homebrew/bin";

  /** @returns Test-only private Unix socket path after successful startup. */
  get socket(): string {
    if (!this.directory) throw new Error("Test PostgreSQL not initialized");
    return join(this.directory, "socket");
  }

  /** @returns Completion after creating this fixture's private cluster with WAL safety enabled. */
  async start(): Promise<void> {
    this.directory = await mkdtemp("/tmp/qk-collab-pg-");
    await mkdir(this.socket, { mode: 0o700 });
    await execute(join(this.bin, "initdb"), ["-D", join(this.directory, "data"), "--auth-local=trust", "--auth-host=reject", "--encoding=UTF8", "--no-locale"], { timeout: 20000 });
    await this.launch();
  }

  /** @returns Completion after an actual PostgreSQL immediate stop and WAL recovery restart. */
  async crashAndRestart(): Promise<void> {
    if (!this.directory || !this.running) throw new Error("Test PostgreSQL not running");
    await execute(join(this.bin, "pg_ctl"), ["stop", "-D", join(this.directory, "data"), "-m", "immediate", "-w", "-t", "10"], { timeout: 15000 });
    this.running = false; await this.launch();
  }

  /** @returns Completion after stopping/removing only this test-created cluster. */
  async close(): Promise<void> {
    if (!this.directory) return;
    if (this.running) await execute(join(this.bin, "pg_ctl"), ["stop", "-D", join(this.directory, "data"), "-m", "fast", "-w", "-t", "10"], { timeout: 15000 });
    this.running = false; await rm(this.directory, { recursive: true, force: true }); this.directory = null;
  }

  /** Starts the already-owned data directory, without listening on any TCP interface. */
  private async launch(): Promise<void> {
    if (!this.directory) throw new Error("Test PostgreSQL directory missing");
    // Generated paths are ASCII without whitespace/shell metacharacters. pg_ctl's -o contains only
    // fixed settings and this test-owned socket; no application/user value enters its shell string.
    const options = `-c listen_addresses='' -c unix_socket_directories=${this.socket} -c shared_buffers=16MB -c max_connections=40`;
    await execute(join(this.bin, "pg_ctl"), ["start", "-D", join(this.directory, "data"), "-l", join(this.directory, "postgres.log"), "-w", "-t", "10", "-o", options], { timeout: 15000 });
    this.running = true;
  }
}
