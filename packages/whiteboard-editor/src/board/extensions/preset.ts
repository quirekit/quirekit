import { Extension, installExtensions, type AnyExtension, type Label } from "@quirekit/whiteboard-core";
import { basicBrushes, brushDefaults, brushes } from "../model/brush";
import { ArtisticBrushes } from "../../extensions/brushes/preset";
import { resolveServices } from "./services";
import { tools } from "./catalog";

/** @param id - Drawing mode. @returns Installable native tool descriptor. */
export function nativeTool(id: string) {
  const spec = tools.find((entry) => entry[0] === id);
  if (!spec) throw new Error("unknown native tool: " + id);
  const [, zh, en, icon, shortcut] = spec;
  return Extension.create({
    name: "tool." + id,
    addTools: () => ({ [id]: { label: { zh, en }, icon, shortcut, element: id } })
  });
}
/** @param brush - Native brush family. @returns Opt-in creation capability independent of file rendering. */
export function nativeBrush(brush: typeof basicBrushes[number]) {
  if (!basicBrushes.some(name => name === brush)) throw new Error("unknown native brush: " + brush);
  return Extension.create({ name: "brush." + brush, requires: ["tool.freedraw"] });
}
export const Freehand = nativeTool("freedraw");
export const Eraser = nativeTool("eraser");
export const Pen = nativeBrush("pen");
export const Pencil = nativeBrush("pencil");
export const Highlighter = nativeBrush("highlighter");
/** Keep the host in charge of the camera, for example on a writing worksheet. */
export const FixedViewport = Extension.create({ name: "fixedViewport" });
export const StarterKit = Extension.create({
  name: "starterKit",
  addOptions: () => ({
    laser: true,
    webCard: true,
    grid: true,
    tools: tools.map((row) => row[0]),
    brushes: [...basicBrushes]
  }),
  addExtensions() {
    const { laser, webCard, tools: ids, brushes: ink } = this.options;
    const list = ids.filter((id) => (laser || id !== "laser") && (webCard || id !== "embeddable"));
    return [
      ...list.map(nativeTool),
      ...(list.includes("freedraw") ? ink.map(nativeBrush) : []),
      ...(this.options.grid ? [Extension.create({ name: "grid" })] : [])
    ];
  }
});

/** @param label - Plain or bilingual name. @param english - Active host language. @returns Display label. */
export function local(label: Label, english: boolean): string {
  return typeof label === "string" ? label : english ? label.en : label.zh;
}

/** Explicit arrays stay authoritative, including the five-brush StarterKit in existing applications. */
export const drawingExtensions = [StarterKit, ArtisticBrushes] as const;

/** @param extensions - Omission installs the full existing palette. @returns Prepared controls and isolated style preferences. */
export function resolveKit(extensions?: readonly AnyExtension[]) {
  const registry = installExtensions(extensions ?? drawingExtensions);
  try {
    for (const [id, spec] of registry.addElements) {
      if (
        tools.some((row) => row[0] === id) ||
        !Number.isSafeInteger(spec.version) ||
        spec.version < 1 ||
        typeof spec.create !== "function"
      )
        throw new Error("invalid element: " + id);
    }
    const palette: typeof tools = [];
    const shortcuts = new Set<string>();
    const fixedViewport = registry.names.has(FixedViewport.name);
    for (const [id, spec] of registry.addTools) {
      if (fixedViewport && id === "hand") continue;
      if (
        tools.some((entry) => entry[0] === id)
          ? !registry.names.has("tool." + id)
          : !registry.addElements.has(spec.element)
      ) {
        throw new Error("invalid whiteboard tool: " + id);
      }
      const key = spec.shortcut?.toUpperCase() ?? "";
      if (key && (!/^[A-Z]$/.test(key) || shortcuts.has(key))) throw new Error("duplicate whiteboard shortcut: " + key);
      if (key) shortcuts.add(key);
      palette.push([id, local(spec.label, false), local(spec.label, true), spec.icon, key]);
    }
    const defaults = brushDefaults();
    const inks = new Map<string, { width: number; color: string }>();
    for (const [id, render] of registry.addInkRenderers) {
      if (!brushes.some(name => name === id) || basicBrushes.some(name => name === id) ||
          (id === "inkWash" || id === "fountain" ? typeof render.outline !== "function" : typeof render.layers !== "function"))
        throw new Error("invalid ink renderer: " + id);
    }
    for (const name of brushes) {
      if (basicBrushes.some(id => id === name) ? registry.names.has("brush." + name) : registry.addInkRenderers.has(name))
        inks.set(name, defaults[name]);
    }
    for (const [name, spec] of registry.addBrushes) {
      if (
        Object.hasOwn(defaults, name) ||
        name.length > 128 ||
        !Number.isInteger(spec.defaultWidth) ||
        spec.defaultWidth < 1 ||
        spec.defaultWidth > 24 ||
        /^preset[0-9]+$/.test(name) ||
        !Number.isSafeInteger(spec.version) ||
        spec.version < 1 ||
        typeof spec.build !== "function"
      )
        throw new Error("invalid brush: " + name);
      inks.set(name, { width: spec.defaultWidth, color: spec.color ?? defaults.pen.color });
    }
    if (registry.addTools.has("freedraw") && !inks.size) inks.set("pen", defaults.pen);
    return { registry, palette, inks, fixedViewport, services: resolveServices(registry) };
  } catch (error) {
    registry.destroy();
    throw error;
  }
}
