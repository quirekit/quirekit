import type { AdmissionEntry, AdmissionLease, AdmissionMetrics, AdmissionOptions } from "./types";

/** Shared process-local authenticated budget; captured work remains counted after a socket disappears. */
export class AdmissionController {
  private readonly tenants = new Map<string, AdmissionEntry>();
  private readonly actors = new Map<string, AdmissionEntry>();
  private readonly limits;
  private refusedConnections = 0;
  private refusedRequests = 0;

  /** @param options - Explicit finite host quotas, independent of untrusted client profile fields. */
  constructor(options: AdmissionOptions = {}) {
    this.limits = { tenants: options.maxTenants ?? 256, actors: options.maxActors ?? 1024,
      tenantConnections: options.connectionsPerTenant ?? 128, actorConnections: options.connectionsPerActor ?? 4,
      tenantRequests: options.requestsPerTenant ?? 64, actorRequests: options.requestsPerActor ?? 4,
      tenantBytes: options.bytesPerTenant ?? 8 * 1024 * 1024, actorBytes: options.bytesPerActor ?? 2 * 1024 * 1024 };
    if (Object.values(this.limits).some(value => !Number.isSafeInteger(value) || value < 1)) throw new Error("Invalid admission quotas");
  }

  /** @returns Identity-free small resource facts; metrics reads do not serialize document content. */
  get metrics(): AdmissionMetrics {
    const actors = [...this.actors.values()];
    return { tenants: this.tenants.size, actors: this.actors.size, pending: actors.reduce((sum, actor) => sum + actor.pending, 0),
      pendingBytes: actors.reduce((sum, actor) => sum + actor.bytes, 0), refusedConnections: this.refusedConnections, refusedRequests: this.refusedRequests };
  }

  /** @param tenantId - Host-authenticated tenant. @param actorId - Host-authenticated actor. @returns Exact socket lease or a bounded refusal before inserting any keys. */
  connect(tenantId: string, actorId: string): AdmissionLease | null {
    if (![tenantId, actorId].every(value => typeof value === "string" && value.length > 0 && value.length <= 200)) throw new Error("Trusted quota identities required");
    const actorKey = JSON.stringify([tenantId, actorId]);
    const actor = this.actors.get(actorKey) ?? { connections: 0, pending: 0, bytes: 0 };
    const tenant = this.tenants.get(tenantId) ?? { connections: 0, pending: 0, bytes: 0 };
    if ((!this.actors.has(actorKey) && this.actors.size >= this.limits.actors)
      || (!this.tenants.has(tenantId) && this.tenants.size >= this.limits.tenants)
      || actor.connections >= this.limits.actorConnections || tenant.connections >= this.limits.tenantConnections) {
      this.refusedConnections += 1; return null;
    }
    this.actors.set(actorKey, actor); this.tenants.set(tenantId, tenant); actor.connections += 1; tenant.connections += 1;
    let closed = false;
    return {
      /** @param bytes - Captured complete RPC bytes. @returns Exact release or refusal while prior calls retain their slots. */
      request: bytes => {
        if (closed || !Number.isSafeInteger(bytes) || bytes < 1 || actor.pending >= this.limits.actorRequests
          || tenant.pending >= this.limits.tenantRequests || actor.bytes + bytes > this.limits.actorBytes || tenant.bytes + bytes > this.limits.tenantBytes) {
          this.refusedRequests += 1; return null;
        }
        actor.pending += 1; tenant.pending += 1; actor.bytes += bytes; tenant.bytes += bytes; let released = false;
        // The budget follows admitted work, not network liveness. Reconnecting cannot bypass
        // a prior uncertain write, and another actor can still use its own independent slot.
        return () => {
          if (released) return; released = true; actor.pending -= 1; tenant.pending -= 1; actor.bytes -= bytes; tenant.bytes -= bytes;
          this.cleanup(actorKey, actor, tenantId, tenant);
        };
      },
      /** Releases this connection once; outstanding calls keep both keys alive. */
      release: () => {
        if (closed) return; closed = true; actor.connections -= 1; tenant.connections -= 1; this.cleanup(actorKey, actor, tenantId, tenant);
      }
    };
  }

  /** @param actorKey - Exact trusted composite key. @param actor - Captured actor entry. @param tenantId - Exact tenant key. @param tenant - Captured tenant entry. */
  private cleanup(actorKey: string, actor: AdmissionEntry, tenantId: string, tenant: AdmissionEntry): void {
    if (!actor.connections && !actor.pending && this.actors.get(actorKey) === actor) this.actors.delete(actorKey);
    if (!tenant.connections && !tenant.pending && this.tenants.get(tenantId) === tenant) this.tenants.delete(tenantId);
  }
}
