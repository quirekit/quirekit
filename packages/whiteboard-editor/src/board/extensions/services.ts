import type { EditorNoticeSource } from "@quirekit/editor-ui/workspace";
import { Extension, type Registry } from "@quirekit/whiteboard-core";
import type { WorkspaceServices } from "./types";

/** @param name - Unique workspace service. @param implementation - Stateless host adapter.
 * @param notice - Optional shared evaluation notice for the workspace.
 * @returns Installable feature. Per-session state belongs to the board or to its abort scope.
 */
export function workspaceService<K extends keyof WorkspaceServices>(name: K, implementation: NonNullable<WorkspaceServices[K]>, notice?: EditorNoticeSource) {
  return Extension.create({ name, addServices: () => ({ [name]: implementation, ...(notice ? { ["notice." + name]: notice } : {}) }) });
}

/** @param registry - Installed definitions for this one workspace.
 * @returns Only services understood by this host, validated before any control becomes visible.
 */
export function resolveServices(registry: Registry): WorkspaceServices {
  const services: WorkspaceServices = {};
  for (const [name, methods] of Object.entries({
    workshop: ["open"], collaboration: ["join", "toggle"], conversion: ["commands", "rows", "chart", "read", "write"]
  })) {
    if (!registry.addServices.has(name)) continue;
    const service = registry.addServices.get(name);
    if (!service || methods.some(key => typeof Reflect.get(service, key) !== "function"))
      throw new Error("invalid workspace service: " + name);
    Object.assign(services, { [name]: service });
  }
  return services;
}
