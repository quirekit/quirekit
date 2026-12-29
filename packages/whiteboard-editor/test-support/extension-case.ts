import { createWhiteboardDocument, createWhiteboardElement, type WhiteboardScene } from "@quirekit/whiteboard";
import {
  createWhiteboardWorkspace,
  Extension,
  FixedViewport,
  StarterKit,
  type Intent,
  type State,
  type TaskContext,
  type InkInput
} from "../src";
import { validated } from "../src/board/model/scene";
import { vectorScene } from "../src/board/render/svg/export";

const eventLog: string[] = [];
const kit = StarterKit.configure({ laser: false, webCard: false, brushes: ["pen"] });
const extra = Extension.create({
  name: "case",
  addCommands: () => ({
    offset: ({ selection }: State, dx: number): Intent | false =>
      selection.length ? { upsert: selection.map((e) => ({ ...e, x: e.x + dx })) } : false,
    invalid: (): Intent => ({ remove: ["missing"] }),
    foreign: ({ selection }: State, id: string): Intent => ({ upsert: [{ ...selection[0]!, id }] }),
    unsafe: ({ selection }: State): Intent => ({ upsert: [{ ...selection[0]!, width: Number.NaN }] })
  }),
  addPanels: () => ({
    inspector: {
      label: "Inspect",
      mount({ container, signal }) {
        container.textContent = "Card inspector";
        signal.addEventListener("abort", () => eventLog.push("panel disposed"), { once: true });
      }
    }
  }),
  addElements: () => ({
    card: {
      version: 1,
      create: ({ start, end }) => ({
        ...createWhiteboardElement("card", "rectangle"),
        x: start.x,
        y: start.y,
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
        backgroundColor: "#a1b2c3"
      })
    }
  }),
  addTools: () => ({ ticket: { label: "Ticket", icon: "square", shortcut: "U", element: "card" } }),
  addKeyboardShortcuts: () => ({ J: "duplicateSelection" }),
  addToolbarItems: () => ({ push: { label: "Push", icon: "arrowRight", command: "offset", args: [10] } }),
  addContextMenuItems: () => ({ push: { label: "Push", icon: "arrowRight", command: "offset", args: [10] } }),
  addBrushes: () => ({
    ribbon: {
      version: 1,
      defaultWidth: 16,
      label: "Ribbon",
      build({ samples, width }: InkInput) {
        const a = samples[0]!,
          b = samples.at(-1)!;
        const left = a.x - width / 2,
          right = b.x + width / 2;
        const upper = a.y - width / 2,
          lower = b.y + width / 2;
        return {
          rings: [
            [
              { x: left, y: upper },
              { x: right, y: upper },
              { x: right, y: lower },
              { x: left, y: lower }
            ]
          ]
        };
      }
    }
  }),
  addTasks: () => ({
    inspect: async ({ scene, preview }: TaskContext, { prefix }: { prefix: string }) => ({
      count: scene.elements.length,
      prefix,
      image: (await preview()).startsWith("data:image/png")
    }),
    pending: async ({ signal }: TaskContext) =>
      new Promise<void>((resolve) => {
        signal.addEventListener("abort", () => {
          eventLog.push("aborted");
          resolve();
        });
      })
  }),
  addImporters: () => ({
    json: { label: "Load", read: async (file) => JSON.parse(await file.text()) as WhiteboardScene }
  }),
  addExporters: () => ({
    json: { label: "Export", write: async ({ scene }) => new Blob([JSON.stringify(scene)], { type: "application/json" }) }
  }),
  onDestroy() {
    eventLog.push("closed");
  }
});

/**
 * @param fixed - Include the optional writing surface policy.
 * @param cells - Install adjacent writing cells for handwriting tests.
 * @returns An independent host above the demo with no local drafts.
 */
export async function mountCase(fixed = false, cells = false) {
  const container = document.createElement("div");
  container.style.cssText = "position:fixed;inset:0;z-index:200;background:white";
  document.body.append(container);
  const doc = createWhiteboardDocument("case");
  const worksheet = Extension.create({
    name: "worksheet",
    /** @returns Two adjacent cells with a shared vertical edge at the scene origin. */
    addWritingAreas: () => ({
      left: { x: -120, y: -60, width: 120, height: 120 },
      right: { x: 0, y: -60, width: 120, height: 120 }
    })
  });
  const editor = await createWhiteboardWorkspace({
    container, document: doc,
    extensions: [kit, extra, ...(fixed ? [FixedViewport] : []), ...(cells ? [worksheet] : [])]
  });
  // This compile-only branch checks inference against the real configured tuple.
  if (false) {
    // @ts-expect-error Commands retain their parameter types.
    editor.commands.offset("7");
    // @ts-expect-error A task must always declare a scope.
    void editor.tasks.inspect({ prefix: "case" });
    // @ts-expect-error One-step view and history operations cannot be composed with an edit.
    editor.chain().undo();
    // @ts-expect-error Brush ids come from the kit and the installed declarations.
    editor.commands.setBrush("absent");
  }
  for (const type of ["strokeStart", "strokeEnd", "transaction", "destroy"] as const)
    editor.on(type, () => eventLog.push(type));
  return {
    editor,
    eventLog,
    async reopen() {
      const scene = JSON.parse(JSON.stringify(await editor.getScene())) as WhiteboardScene;
      editor.destroy();
      const bare = await createWhiteboardWorkspace({ container, document: { ...doc, scene }, extensions: [] });
      const png = (await bare.snapshotPage()).preview.dataUrl;
      const svg =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(await vectorScene(document, validated(await bare.getScene())));
      const saved = await bare.getScene();
      bare.destroy();
      return { png, svg, saved };
    }
  };
}
declare global {
  interface Window {
    /** Only installed by the isolated extension acceptance tests. */
    extensionCase: Awaited<ReturnType<typeof mountCase>>;
  }
}
