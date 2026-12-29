import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowchartNode, FlowchartImage, FlowchartImageCrop, FlowchartIcon } from "@quirekit/flowchart";
/** Source-bound media task; no mutation while browsing. */
export interface FlowMediaRequest {
  /** Opening controller identity. */ readonly owner: FlowchartEditor;
  /** Opening content generation. */ readonly version: number;
  /** Initial chooser tab. */ readonly tab: "upload" | "icons";
  /** Captured replacement target, absent inserts a new node. */ readonly node?: FlowchartNode;
}

/** Transient values of an image insertion or replacement. */
export interface FlowMediaDraft {
  /** Chooser page. */ readonly tab: string;
  /** Last accepted upload. */ readonly file: File | undefined;
  /** Current imported or original image. */ readonly image: FlowchartImage | undefined;
  /** Built-in icon in place of a file. */ readonly icon: FlowchartIcon | undefined;
  /** Editable description. */ readonly alt: string;
  /** Icon color independent of document theme changes. */ readonly color: string;
  /** Bounds in the immutable original. */ readonly crop: FlowchartImageCrop;
  /** Mapping to the node frame. */ readonly fit: "contain" | "cover";
  /** Keep frame proportions on resize. */ readonly locked: boolean;
  /** Upload decoding in progress. */ readonly busy: boolean;
  /** Original source currently being cropped. */ readonly cropping: boolean;
  /** The cropper has measured its source. */ readonly cropReady: boolean;
  /** Text composition has not committed yet. */ readonly composing: boolean;
  /** Most recent validation or import error. */ readonly error: string;
}
