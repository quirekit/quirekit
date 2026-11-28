import { createOFDArchive } from "../../../../package/archive";
import { openOFDSource } from "../../../index";
import { namespace } from "../../../test-support/fixture";

/**
 * Creates a minimal page with a declared image, or a blank page without a resource declaration.
 * @param raster - Resource bytes, a missing file, or no declaration.
 * @param format - Declared image format.
 * @returns Package bytes, resource path and opened source.
 */
export function archiveRasterFixture(raster: Uint8Array | "missing" | "none", format: "PNG" | "JPEG" = "PNG") {
  const hasImage = raster !== "none", filename = format === "PNG" ? "image.png" : "image.jpg", imagePath = `Doc/Res/${filename}`;
  const entries = new Map<string, Uint8Array | string>([
    ["OFD.xml", `<ofd:OFD xmlns:ofd="${namespace}" Version="1.0" DocType="OFD"><ofd:DocBody><ofd:DocInfo><ofd:DocID>0123456789abcdef0123456789abcdef</ofd:DocID></ofd:DocInfo><ofd:DocRoot>Doc/Document.xml</ofd:DocRoot></ofd:DocBody></ofd:OFD>`],
    ["Doc/Document.xml", `<ofd:Document xmlns:ofd="${namespace}"><ofd:CommonData><ofd:MaxUnitID>5</ofd:MaxUnitID><ofd:PageArea><ofd:PhysicalBox>0 0 210 140</ofd:PhysicalBox></ofd:PageArea>${hasImage ? "<ofd:DocumentRes>Res.xml</ofd:DocumentRes>" : ""}</ofd:CommonData><ofd:Pages><ofd:Page ID="1" BaseLoc="Page.xml"/></ofd:Pages></ofd:Document>`],
    ["Doc/Page.xml", `<ofd:Page xmlns:ofd="${namespace}"><ofd:Content><ofd:Layer ID="2">${hasImage ? '<ofd:ImageObject ID="3" Boundary="10 10 40 20" CTM="40 0 0 20 0 0" ResourceID="5"/>' : ""}</ofd:Layer></ofd:Content></ofd:Page>`]
  ]);
  if (hasImage) entries.set("Doc/Res.xml", `<ofd:Res xmlns:ofd="${namespace}" BaseLoc="Res"><ofd:MultiMedias><ofd:MultiMedia ID="5" Type="Image" Format="${format}"><ofd:MediaFile>${filename}</ofd:MediaFile></ofd:MultiMedia></ofd:MultiMedias></ofd:Res>`);
  if (raster instanceof Uint8Array) entries.set(imagePath, raster);
  const bytes = createOFDArchive(entries);
  return { bytes, imagePath, source: openOFDSource(bytes) };
}

/** @param fixture - Opened OFD fixture. @returns Archive items for GB/T 42133-2022 6.2.6 e and f. */
export function rasterItems({ source }: ReturnType<typeof archiveRasterFixture>) {
  const { items } = source.inspectArchive();
  return { format: items.find(item => item.id === "raster-formats"), custom: items.find(item => item.id === "image-custom-data") };
}
