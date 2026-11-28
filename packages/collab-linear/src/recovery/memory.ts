import { copy } from "@quirekit/collab-service";
import type { DraftBase, DraftChange, DraftKey, DraftStore, StoredBranch } from "./types";

/** In-memory draft storage for tests and hosts without persistent storage. */
export class MemoryDraftStore implements DraftStore {
  private readonly logs = new Map<string, { base: DraftBase; changes: DraftChange[] }>();
  private readonly branches = new Map<string, StoredBranch>();

  /** @param key - Draft. @param base - New base. @returns Completion. */
  async writeBase(key: DraftKey, base: DraftBase): Promise<void> {
    const log = this.logs.get(id(key));
    this.logs.set(id(key), { base: copy(base), changes: (log?.changes ?? []).filter((change) => change.index >= base.through) });
  }

  /** @param key - Draft. @param changes - New changes. @returns Completion. */
  async appendChanges(key: DraftKey, changes: readonly DraftChange[]): Promise<void> {
    const log = this.logs.get(id(key));
    if (log === undefined) throw new Error("No active log");
    log.changes.push(...copy(changes).filter((change) => change.index >= log.base.through));
  }

  /** @param key - Draft. @returns Log or null. */
  async readLog(key: DraftKey) { const log = this.logs.get(id(key)); return log === undefined ? null : copy(log); }

  /** @param key - Draft. @returns Completion. */
  async clearLog(key: DraftKey): Promise<void> { this.logs.delete(id(key)); }

  /** @param branch - Branch. @returns Completion. */
  async saveBranch(branch: StoredBranch): Promise<void> { this.branches.set(branch.id, copy(branch)); }

  /** @param document - Document. @returns Branches oldest first. */
  async listBranches(document: string): Promise<readonly StoredBranch[]> {
    return copy([...this.branches.values()].filter((branch) => branch.document === document).sort((a, b) => a.at - b.at));
  }

  /** @param branchId - Branch. @returns Completion. */
  async deleteBranch(branchId: string): Promise<void> { this.branches.delete(branchId); }

  /** @param document - Document. @returns Active logs. */
  async listLogs(document: string): Promise<readonly DraftKey[]> {
    return [...this.logs.keys()].map((key) => JSON.parse(key) as DraftKey).filter((key) => key.document === document);
  }
}

/** @param key - Draft key. @returns Map key. */
function id(key: DraftKey): string { return JSON.stringify({ document: key.document, client: key.client }); }
