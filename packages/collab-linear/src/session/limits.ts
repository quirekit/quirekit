import type { ResolvedLimits, SessionLimits } from "./types";

/**
 * Fills in the proposal's default limits (R4, R5, R8, R9, R17).
 *
 * @param limits - Configured limits.
 * @returns Complete limits.
 */
export function resolveLimits(limits: SessionLimits = {}): ResolvedLimits {
  return {
    pingMs: limits.pingMs ?? 5_000, livenessMs: limits.livenessMs ?? 15_000,
    uploadMs: limits.uploadMs ?? 10_000, queueMs: limits.queueMs ?? 30_000, executeMs: limits.executeMs ?? 30_000,
    pullMs: limits.pullMs ?? 10_000, pullAttempts: limits.pullAttempts ?? 3,
    cacheEntries: limits.cacheEntries ?? 1_000, cacheBytes: limits.cacheBytes ?? 8 * 1024 * 1024,
    maxPending: limits.maxPending ?? 2_000, maxPendingBytes: limits.maxPendingBytes ?? 16 * 1024 * 1024, offlineMs: limits.offlineMs ?? 5 * 60_000,
    submitChanges: limits.submitChanges ?? 64, submitBytes: limits.submitBytes ?? 1024 * 1024, changeBytes: limits.changeBytes ?? 4 * 1024 * 1024, frameBytes: limits.frameBytes ?? 1024 * 1024,
    reconnectMs: limits.reconnectMs ?? 250, reconnectMaxMs: limits.reconnectMaxMs ?? 5_000
  };
}

