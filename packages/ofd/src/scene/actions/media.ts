import type { OFDSourceDocument } from "../../preservation/source";
import type { SourceElement } from "../../preservation/xml/types";
import { sceneBoolean, sceneReference } from "../read/helpers";
import type { SceneResources } from "../read/types";
import type { OFDSceneMediaAction } from "../types";

/**
 * @param target - Native Sound or Movie target.
 * @param source - Current immutable package.
 * @param documentPath - Owner of the resource ID space.
 * @param resources - Visible multimedia declarations.
 * @returns Type-checked playback instructions with package locations, without reading payloads.
 */
export function readMediaAction(target: SourceElement, source: OFDSourceDocument, documentPath: string,
  resources: SceneResources): OFDSceneMediaAction | undefined {
  const resourceId = sceneReference(target.attributes.get("ResourceID")?.value.trim());
  const media = resources.media.get(resourceId);
  const path = media && source.resolveEntryPath(media.path);
  if (!media || !path || target.children.length || target.text.trim()) return;
  const common = { resourceId, documentPath, path, ...(media.format && { format: media.format }) };
  if (target.localName === "Movie" && media.type === "Video") {
    const operator = target.attributes.get("Operator")?.value ?? "Play";
    if (operator === "Play" || operator === "Stop" || operator === "Resume" || operator === "Pause") {
      return { ...common, type: "movie", operator };
    }
  }
  if (target.localName !== "Sound" || media.type !== "Audio") return;
  const raw = target.attributes.get("Volume")?.value.trim() ?? "100", volume = Number(raw);
  if (!/^[+-]?\d+$/u.test(raw) || volume < 0 || volume > 100) return;
  const repeat = sceneBoolean(target, "Repeat", false);
  const synchronous = sceneBoolean(target, "Synchronous", false) && !repeat;
  return { ...common, type: "sound", volume, repeat, synchronous };
}
