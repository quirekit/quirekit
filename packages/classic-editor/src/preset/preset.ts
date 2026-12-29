import { classicExtensionPreset } from "./extensions";
import { ClassicEditorKit } from "../extensions/kit";
import type { ClassicEditorPreset, ClassicEditorShellOptions } from "../types";
import { classicEditorBuiltinPlugin } from "./builtin/plugin";
import { updateClassicEditorPresetPresentation } from "../runtime/updates/presentation";

export { defaultClassicEditorFeatures } from "./extensions";

/** Default shell visibility for the product preset. */
export const defaultClassicEditorShell: Readonly<ClassicEditorShellOptions> =
  Object.freeze({
    menuBar: true,
    ribbon: true,
    toolbar: true,
    ruler: false,
    leftSidebar: true,
    rightSidebar: false,
    statusBar: true,
    activeRibbonTab: "home",
    commandBar: Object.freeze({})
  });

/** Product-neutral preset for a paginated Classic editor shell. */
export const classicEditorPreset: ClassicEditorPreset = Object.freeze({
  ...classicExtensionPreset(ClassicEditorKit),
  plugins: [classicEditorBuiltinPlugin],
  shell: defaultClassicEditorShell,
  updatePresentation: updateClassicEditorPresetPresentation
});
