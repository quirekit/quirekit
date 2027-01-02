import { OFDSourceError } from "../../preservation/error";
import { openOFDSource, type OFDSourceDocument } from "../../preservation/source";
import { ofdNamespace, parseSourceXml, sourceChild } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSceneDocument, OFDSceneDiagnostic } from "../types";
import { readScenePage } from "./page";
import type { SceneContext, ScenePageSnapshot, SceneSnapshot } from "./types";
import type { SealPicture } from "../signatures/types";

/**
 * Fully derives independent physical-page scenes without consulting retained output.
 * @param source - Canonical immutable OFD revision.
 * @returns Independent display data and explicit compatibility diagnostics.
 */
export function readOFDScene(source: OFDSourceDocument): OFDSceneDocument {
  return readSceneSnapshot(source).scene;
}

/**
 * Derives current display output, reusing only fully certified page dependencies.
 * @param source - Current canonical source revision.
 * @param previous - Sole previous reader-owned snapshot, when retained.
 * @returns A complete next snapshot, published by its owner only after success.
 */
export function readSceneSnapshot(
  source: OFDSourceDocument,
  previous?: SceneSnapshot
): SceneSnapshot {
  const changed = previous && new Set(source.changedEntriesSince(previous.source));
  // A changed resource declaration can invalidate all scenes while page payloads stay identical.
  // The reader only reuses byte objects for entries proven unchanged by the source.
  const roots = previous?.roots ?? new WeakMap<Uint8Array, SourceElement>();
  const assets = new Map<string, Uint8Array | undefined>();
  const documents = new Map<string, string>();
  const pages = new Map<string, ScenePageSnapshot>();
  const sealPictures = new Map<string, SealPicture | Error>();
  const embedded = new Map<string, OFDSceneDocument | Error>();
  let embeddedBytes = 0;
  const diagnostics: OFDSceneDiagnostic[] = [];
  let graphicCount = 0;

  for (const page of source.pages) {
    const firstInDocument = !documents.has(page.documentPath);
    if (firstInDocument) {
      documents.set(page.documentPath, documentPaintSignature(loadXml(page.documentPath), page.path));
    }

    const prior = previous?.pages.get(page.path);
    // Metadata and ID allocation do not change drawing declarations. All other dependencies remain exact.
    const retain =
      changed &&
      prior?.id === page.id &&
      prior.documentPath === page.documentPath &&
      documents.get(page.documentPath) === previous?.documents.get(page.documentPath) &&
      [...prior.dependencies].every(path => path === page.documentPath || !changed.has(path));
    let snapshot = retain ? prior : undefined;

    if (retain) {
      for (const path of prior.dependencies) {
        if (!changed.has(path) && previous?.assets.has(path)) {
          assets.set(path, previous.assets.get(path));
        }
      }
    }
    if (!snapshot) {
      const dependencies = new Set<string>();
      const context: SceneContext = {
        source,
        diagnostics: [],
        resources: new Map(),
        graphicCount: 0,
        sealPictures,
        readEmbedded,
        xml: path => {
          dependencies.add(source.resolveEntryPath(path) ?? path);
          return loadXml(path);
        },
        readEntry: path => {
          dependencies.add(source.resolveEntryPath(path) ?? path);
          return readEntry(path);
        }
      };
      const output = readScenePage(page, context, firstInDocument);
      snapshot = {
        id: page.id,
        documentPath: page.documentPath,
        dependencies,
        page: output,
        diagnostics: Object.freeze(context.diagnostics),
        graphicCount: context.graphicCount
      };
    }

    graphicCount += snapshot.graphicCount;

    if (graphicCount > 100_000) {
      throw new OFDSourceError("图元超过预览数量上限。");
    }

    pages.set(page.path, snapshot);
    diagnostics.push(...snapshot.diagnostics);
  }
  // The early namespace is read as the standard one; the document says so once, on its first page.
  const root = source.readEntry("OFD.xml");
  const first = source.pages[0];

  if (
    first &&
    root &&
    /\sxmlns(?::[\w.-]+)?\s*=\s*["']http:\/\/www\.ofdspec\.org\/?["']/u.test(
      new TextDecoder().decode(root.subarray(0, 4096))
    )
  ) {
    diagnostics.unshift(
      Object.freeze({
        pagePath: first.path,
        message:
          "文件使用早期命名空间 http://www.ofdspec.org，已按标准命名空间读取；保存改动时整份按标准命名空间写回。"
      })
    );
  }

  const scene = Object.freeze({
    pages: Object.freeze([...pages.values()].map(snapshot => snapshot.page)),
    diagnostics: Object.freeze(diagnostics)
  });
  return { source, scene, documents, pages, assets, roots };

  /**
   * Reuses the standard scene reader with a smaller archive budget and no nested signed documents.
   * @param scope - Outer asset identity.
   * @param bytes - Embedded seal archive.
   * @returns Independently derived scene.
   */
  function readEmbedded(scope: string, bytes: Uint8Array): OFDSceneDocument {
    const cached = embedded.get(scope);
    if (cached instanceof Error) {
      throw cached;
    }
    if (cached) {
      return cached;
    }
    try {
      const nested = openOFDSource(bytes, {
        maxArchiveBytes: 8 * 1024 * 1024,
        maxEntryBytes: 8 * 1024 * 1024,
        maxTotalEntryBytes: 32 * 1024 * 1024,
        maxEntries: 256
      });
      if (nested.signatureStatus !== "absent" || nested.pages.length !== 1) {
        throw new OFDSourceError("签章 OFD 外观必须是单页且不含嵌套签章。");
      }

      const snapshot = readSceneSnapshot(nested);
      const size = [...snapshot.assets.values()].reduce(
        (sum, asset) => sum + (asset?.length ?? 0),
        0
      );

      if (embeddedBytes + size > 32 * 1024 * 1024) {
        throw new OFDSourceError("嵌入签章资源超过预览总量上限。");
      }

      embeddedBytes += size;
      embedded.set(scope, snapshot.scene);
      return snapshot.scene;
    } catch (error) {
      if (error instanceof Error) {
        embedded.set(scope, error);
      }
      throw error;
    }
  }

  /**
   * Reads each current asset once, including assets shared by different pages.
   * @param path - Package entry.
   * @returns Independent scene bytes.
   */
  function readEntry(requested: string): Uint8Array | undefined {
    // A reference whose letter case differs from the only matching member still finds it.
    const path = source.resolveEntryPath(requested) ?? requested;
    if (!assets.has(path)) {
      assets.set(
        path,
        changed && !changed.has(path) && previous?.assets.has(path)
          ? previous.assets.get(path)
          : source.readEntry(path)
      );
    }
    return assets.get(path);
  }

  /**
   * Parses each current XML once while page contexts separately declare dependencies.
   * @param path - Package entry.
   * @returns Namespace-validated root.
   */
  function loadXml(path: string): SourceElement {
    const data = readEntry(path);

    if (!data) {
      throw new OFDSourceError(`预览资源缺失 ${path}。`);
    }
    const existing = roots.get(data);
    if (existing) return existing;

    // Pages and resources the editor wrote are well-formed by construction; content read from the package is checked.
    const root = parseSourceXml(data, path, source.isWrittenEntry(path)).root;

    if (root.namespace !== ofdNamespace) {
      throw new OFDSourceError("预览资源的命名空间无效。");
    }

    roots.set(data, root);
    return root;
  }
}

/**
 * Identifies every document declaration consumed by page drawing and area inheritance.
 * @param document - Current Document root.
 * @param first - Physical owner of any DO declaration.
 * @returns Drawing-only signature, independent of lexical source offsets.
 */
function documentPaintSignature(document: SourceElement, first: string): string {
  const common = sourceChild(document, "CommonData");
  const annotations = sourceChild(document, "Annotations");
  const actions = sourceChild(document, "Actions"), bookmarks = sourceChild(document, "Bookmarks");
  return JSON.stringify([
    common && elementSignature(common, true),
    actions && [first, elementSignature(actions)],
    bookmarks && elementSignature(bookmarks),
    annotations && elementSignature(annotations)
  ]);
}

/**
 * Compares namespace, attributes, text and children without retaining parser ancestry.
 * @param element - Drawing declaration.
 * @param common - Whether direct MaxUnitID children belong to ID allocation.
 * @returns Complete structural signature data.
 */
function elementSignature(element: SourceElement, common = false): unknown {
  return [
    element.namespace,
    element.localName,
    [...element.attributes].map(([name, attribute]) => [name, attribute.value]),
    element.text.trim(),
    element.children
      .filter(
        child => !(common && child.namespace === ofdNamespace && child.localName === "MaxUnitID")
      )
      .map(child => elementSignature(child))
  ];
}
