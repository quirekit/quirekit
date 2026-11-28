import { v4 as uuidv4 } from "uuid";
import { open, mkdir, rename, unlink } from "node:fs/promises";
import { dirname } from "node:path";

import { canonical } from "../json/canonical";

/**
 * Atomically replaces a local JSON file and syncs its data and parent directory.
 * @param path - Destination owned by the caller.
 * @param value - Complete JSON-safe next state.
 * @returns Completion after the local filesystem durability boundary.
 */
export async function writeAtomicJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${uuidv4()}.tmp`;
  try {
    const file = await open(temporary, "wx", 0o600);
    try { await file.writeFile(canonical(value)); await file.sync(); } finally { await file.close(); }
    await rename(temporary, path);
    const directory = await open(dirname(path), "r");
    try { await directory.sync(); } finally { await directory.close(); }
  } finally { await unlink(temporary).catch(() => undefined); }
}

/**
 * Acquires a local filesystem CAS lock. Crashed locks require explicit host recovery.
 * @param path - Data file whose writer is being fenced.
 * @param action - Complete read/compare/write critical section.
 * @returns Action result, or throws when the writer lock is occupied.
 */
export async function withFileLock<T>(path: string, action: () => Promise<T>): Promise<T> {
  await mkdir(dirname(path), { recursive: true });
  const lock = `${path}.lock`;
  const handle = await open(lock, "wx", 0o600);
  try { return await action(); } finally { await handle.close(); await unlink(lock); }
}
