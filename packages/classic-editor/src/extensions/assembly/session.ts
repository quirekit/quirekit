import { Extension, type QuireAnyExtension } from "@quirekit/core";
import { Link } from "@quirekit/extension-link";
import { classicAdditionalTextStyles } from "../formatting/marks";
import { createClassicKit } from "./kit";

/** Compatibility preset for consumers that already install a generic StarterKit. */
export const classicTextExtensions: readonly QuireAnyExtension[] = [...classicAdditionalTextStyles, Link];

/**
 * @param kit - Classic kit with optional presentation contributions.
 * @returns The ordinary document schema, independent of the view and Word presets.
 */
export function classicDocumentDefaults(kit: QuireAnyExtension = createClassicKit()): QuireAnyExtension[] {
  return [kit, Link];
}

/**
 * Reserve names in the three built-in groups before Core assigns mark ranks.
 * Keep factories lazy so configure(), parent hooks and per-editor storage still work.
 * @param group - Built-in kit or one of its two aggregate children.
 * @param reserved - Names supplied by the instance or a plugin.
 * @returns A derived group that leaves user-defined extension trees untouched.
 */
function reserveSlots(group: Extension, reserved: ReadonlySet<string>): QuireAnyExtension {
  return group.extend({
    /** @returns Original child order without providers replaced by the host. */
    addExtensions() {
      const parent = this.parent as (() => readonly QuireAnyExtension[]) | undefined;
      return (parent?.() ?? []).filter(child => !reserved.has(child.name)).map(child =>
        child instanceof Extension && (child.name === "classicEditorFormatting" || child.name === "starterKit")
          ? reserveSlots(child, reserved) : child);
    },
  });
}

/**
 * @param preset - Resolved preset. Omit for Classic defaults or pass an empty array for a bare host.
 * @param instance - Explicit instance extensions in registration order.
 * @param plugins - Contributions already selected for the active surface.
 * @returns Preset, instance and plugin providers in installation order.
 */
export function createClassicSessionExtensions(
  preset: readonly QuireAnyExtension[] = classicDocumentDefaults(),
  instance: readonly QuireAnyExtension[] = [],
  plugins: readonly QuireAnyExtension[] = [],
): QuireAnyExtension[] {
  if (!instance.length && !plugins.length) return [...preset];
  const reserved = new Set([...instance, ...plugins].map(extension => extension.name));
  const defaults = preset.filter(extension => !reserved.has(extension.name)).map(extension =>
    extension instanceof Extension && extension.name === "classicEditorKit" ? reserveSlots(extension, reserved) : extension);
  return [...defaults, ...instance, ...plugins];
}
