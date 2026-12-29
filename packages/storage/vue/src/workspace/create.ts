import { createStorageWorkspace as createWorkspace } from "@quirekit/storage/workspace";
import { vueStorageBindings } from "../state.js";
import type { CreateStorageWorkspaceOptions, StorageWorkspace } from "./types.js";

/**
 * @param options - Provider catalog and persistence owned by the host.
 * @returns Workspace backed by Vue refs.
 */
export function createStorageWorkspace(options: CreateStorageWorkspaceOptions): StorageWorkspace {
  return createWorkspace(options, vueStorageBindings) as StorageWorkspace;
}
