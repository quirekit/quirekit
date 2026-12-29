import { whiteboardMaximumBytes } from "@quirekit/whiteboard";

/**
 * Decode SVG strictly as an inert image and persist only the normalized bitmap.
 * @param owner - Canvas document.
 * @param file - User-chosen local SVG.
 * @returns Raster accepted by all existing scene readers.
 */
export async function vectorImage(owner: Document, file: File): Promise<File> {
  if (file.size > whiteboardMaximumBytes) throw new Error("size");
  const source = await file.text();
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("doctype");
  const xml = new DOMParser().parseFromString(source, "image/svg+xml");
  if (xml.documentElement.localName !== "svg" || xml.querySelector("parsererror")) throw new Error("svg");
  const allowed = new Set(
    "svg g image title desc defs path rect ellipse polygon polyline line circle text tspan clipPath mask pattern linearGradient radialGradient stop marker".split(
      " "
    )
  );
  for (const element of xml.querySelectorAll("*")) {
    if (!allowed.has(element.localName) || element.namespaceURI !== "http://www.w3.org/2000/svg") throw new Error("unsupported");
    for (const attr of element.attributes) {
      if (
        element.localName === "image" &&
        attr.localName === "href" &&
        /^data:image\/(?:png|jpeg);base64,[a-z0-9+/]+=*$/i.test(attr.value)
      )
        continue;
      if (/^on|^href$|^base$|^src$/i.test(attr.localName) || /url\s*\(\s*[^#]|@import|javascript:|\\/i.test(attr.value))
        throw new Error("external");
    }
  }
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(xml.documentElement)], { type: "image/svg+xml" })
  );
  try {
    const img = owner.createElement("img");
    img.src = url;
    await img.decode();
    const canvas = owner.createElement("canvas"),
      k = Math.min(2, 4096 / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) =>
        blob ? resolve(new File([blob], "image.png", { type: "image/png" })) : reject(new Error("decode"))
      )
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
