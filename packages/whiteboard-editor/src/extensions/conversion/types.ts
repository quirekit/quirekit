/** Native node declarations in source order. */
export type Nodes = Map<string, { shape: "rectangle" | "ellipse" | "diamond"; text: string; round: boolean }>;
/** Logical graph connections. Explicit markers take precedence over the flowchart default. */
export type Edges = {
  from: string;
  to: string;
  label: string;
  arrow: boolean;
  dashed: boolean;
  start?: string | null;
  end?: string | null;
}[];
