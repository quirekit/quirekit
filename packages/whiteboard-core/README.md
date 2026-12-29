# @quirekit/whiteboard-core

Define and install extensions for QuireKit whiteboards. Each workspace owns its options, storage, command tables and lifecycle. The package can load without a DOM. `@quirekit/whiteboard` validates scenes and `@quirekit/whiteboard-editor` handles browser input and painting.

[Plugin catalog](https://docs.quirekit.com/en/whiteboard/plugins) · [Develop a plugin](https://docs.quirekit.com/en/whiteboard/extensions)

## Mark selected objects in red

Give the `#board` container a width and height. After installing the extension below, draw a stroke, switch to Select, then right-click the stroke to mark it red.

```sh
pnpm add @quirekit/whiteboard @quirekit/whiteboard-core @quirekit/whiteboard-editor @quirekit/unocss-preset
```

```ts
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { Extension, type Intent, type State } from "@quirekit/whiteboard-core";
import { createWhiteboardWorkspace, StarterKit } from "@quirekit/whiteboard-editor";
import "@quirekit/unocss-preset/quirekit.css";
import "@quirekit/whiteboard-editor/styles.css";

const Emphasis = Extension.create({
  name: "emphasis",
  addOptions: () => ({ color: "#d4380d" }),
  addCommands() {
    return {
      emphasize: ({ selection }: State): Intent | false =>
        selection.length
          ? { upsert: selection.map(item => ({ ...item, strokeColor: this.options.color })) }
          : false
    };
  },
  addContextMenuItems: () => ({
    emphasis: { command: "emphasize", label: { zh: "标红", en: "Mark red" }, icon: "inkPen" }
  })
});

const editor = await createWhiteboardWorkspace({
  container: document.querySelector<HTMLElement>("#board")!,
  document: createWhiteboardDocument("example"),
  extensions: [StarterKit.configure({ laser: false }), Emphasis]
});

editor.commands.setBrush("pencil");
```

With an object selected, the following code duplicates it and marks the copy in one undoable edit.

```ts
if (editor.can().emphasize()) {
  editor.chain().duplicateSelection().emphasize().run();
}
```

- Omit `extensions` for the full preset. An explicit array installs the listed extensions. The preset controls drawing tools and brushes. Selection, navigation, history and decoding existing files remain workspace features.
- Commands return edit intents. Keep them pure because preflight calls them too. Use `addTasks` for asynchronous work and pass a `scope` of `page` or `selection`. An empty selection rejects the request.
- Brushes return closed contours in local coordinates and tools return native objects. The resulting content stays visible when the extension is absent. Extensions come from trusted application code. Board files cannot load scripts.
- Call `editor.destroy()` when disposing a manually mounted workspace. Vue and React components manage disposal automatically.
