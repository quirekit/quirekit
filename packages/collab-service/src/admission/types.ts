/** Finite host-authenticated, process-local quotas; deployments may layer a shared external limiter. */
export interface AdmissionOptions {
  /** Maximum tracked tenants including captured outstanding work; default 256. */
  readonly maxTenants?: number;
  /** Maximum tracked actor keys including captured outstanding work; default 1024. */
  readonly maxActors?: number;
  /** Simultaneous sockets per trusted tenant; default 128. */
  readonly connectionsPerTenant?: number;
  /** Simultaneous sockets per trusted tenant/actor; default 4. */
  readonly connectionsPerActor?: number;
  /** Captured outstanding RPCs per tenant; default 64. */
  readonly requestsPerTenant?: number;
  /** Captured outstanding RPCs across all sockets of one actor; default 4. */
  readonly requestsPerActor?: number;
  /** Captured input bytes per tenant; default 8 MiB. */
  readonly bytesPerTenant?: number;
  /** Captured input bytes across all sockets of one actor; default 2 MiB. */
  readonly bytesPerActor?: number;
}

/** One exact connection's quota lifetime; closed sockets cannot acquire fresh work. */
export interface AdmissionLease {
  /** @param bytes - Captured complete RPC bytes. @returns Exact once-only request release, or null on resource refusal. */
  request(bytes: number): (() => void) | null;
  /** Releases only this socket pin; pending work retains its budget until its own release. */
  release(): void;
}

/** Small resource facts containing neither identities nor document contents. */
export interface AdmissionMetrics {
  /** Tracked tenant keys, including captured work after socket close. */
  readonly tenants: number;
  /** Tracked tenant/actor keys, including captured work after socket close. */
  readonly actors: number;
  /** Outstanding captured RPCs. */
  readonly pending: number;
  /** Outstanding captured input bytes. */
  readonly pendingBytes: number;
  /** Connections refused by this finite policy. */
  readonly refusedConnections: number;
  /** RPCs refused without dropping their original client attempt. */
  readonly refusedRequests: number;
}

/** Internal budget state, retained until both sockets and captured calls release it. */
export interface AdmissionEntry {
  /** Current socket references. */
  connections: number;
  /** Captured RPC references. */
  pending: number;
  /** Serialized captured input bytes. */
  bytes: number;
}
