import { defineConfig } from "tsdown";

// Ship the shared implementation without requiring the Vue distribution in a React application.
const boundaries = {
  alwaysBundle: [/^@quirekit\/ui(?:\/|$)/],
  neverBundle: [/^react(?:-dom)?(?:\/|$)/, /^@ark-ui\/react(?:\/|$)/]
};
export default defineConfig({
  // Preserve family boundaries so a button-only import can drop the editor artwork and overlay machines.
  entry: {
    index: "src/index.ts",
    shared: "src/providers/shared.ts",
    button: "src/button/button.tsx",
    kbd: "src/kbd/kbd.tsx",
    select: "src/select/select.tsx",
    dialog: "src/dialog/dialog.tsx",
    tooltip: "src/tooltip/tooltip.tsx",
    toolbar: "src/toolbar/toolbar.tsx",
    popover: "src/popover/popover.tsx",
    hover: "src/popover/hover.tsx",
    layout: "src/layout/index.ts",
    prose: "src/prose/index.ts",
    drawer: "src/drawer/drawer.tsx",
    actions: "src/drawer/actions.tsx",
    menu: "src/menu/index.ts",
    display: "src/display/index.ts",
    navigation: "src/navigation/index.ts",
    fields: "src/fields/index.ts",
    image: "src/image/index.ts",
    content: "src/content/index.ts",
    temporal: "src/temporal/index.ts",
    media: "src/media/index.ts",
    interaction: "src/interaction/index.ts",
    feedback: "src/feedback/index.ts",
    table: "src/table/table.tsx",
    commands: "src/commands/index.ts",
    messages: "src/chat/messages/index.ts",
    collections: "src/collections/index.ts",
    tasks: "src/tasks/index.ts",
    gallery: "src/gallery/index.ts",
    color: "src/color/index.ts",
    surfaces: "src/surfaces/index.ts",
    comment: "src/comment/index.ts",
    composer: "src/chat/composer/index.ts",
    site: "src/site/navigation.tsx",
    form: "src/form/index.ts",
    disclosure: "src/toolbar/disclosure.tsx",
    edit: "src/edit/bar.tsx",
    items: "src/toolbar/item.tsx"
  },
  format: "esm",
  platform: "browser",
  fixedExtension: true,
  dts: true,
  clean: true,
  banner: { js: '"use client";' },
  deps: { ...boundaries, dts: boundaries }
});
