import { parseSourceXml, ofdNamespace } from "../xml/parse";
import type { SourceBase } from "../model/types";
import type { SourceElement } from "../xml/types";
import type { OFDSourceObjectKind } from "../types";
import { readSourcePageTemplates, sourcePageTemplateEntry } from "./read";
import type { OFDPageTemplateObject } from "./types";

const kinds: ReadonlySet<string> = new Set<OFDSourceObjectKind>([
  "TextObject",
  "PathObject",
  "ImageObject",
  "CompositeObject"
]);

/**
 * Lists the drawing objects inside every template page a document declares, including those nested in page blocks.
 * Page objects are listed by the source's `objects`; template objects are not, so records that name template drawings
 * by ID are checked against this list.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Objects in template declaration order, then document order within each template.
 */
export function readSourcePageTemplateObjects(
  base: SourceBase,
  documentPath: string
): readonly OFDPageTemplateObject[] {
  const objects: OFDPageTemplateObject[] = [];
  for (const template of readSourcePageTemplates(base, documentPath)) {
    const path = sourcePageTemplateEntry(base, documentPath, template.id);
    const data = path && base.entries.get(path);

    if (!path || !data) {
      continue;
    }

    const visit = (element: SourceElement): void => {
      const id = element.attributes.get("ID")?.value;
      if (element.namespace === ofdNamespace && kinds.has(element.localName) && id !== undefined) {
        objects.push(
          Object.freeze({
            templateId: template.id,
            templateName: template.name,
            templatePath: path,
            id,
            kind: element.localName as OFDSourceObjectKind
          })
        );
      }
      element.children.forEach(visit);
    };
    visit(parseSourceXml(data, path).root);
  }
  return Object.freeze(objects);
}
