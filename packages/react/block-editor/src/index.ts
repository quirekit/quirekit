export { BlockEditor } from "./editor";
export type { DocumentEditorProps as BlockEditorProps } from "@quirekit/core-react";
export { AiChatPanel as BlockEditorAssistant, type AiChatPanelProps as BlockEditorAssistantProps } from "@quirekit/ai-chat-react";
export { BlockEditorWorkspace } from "./workspace/surface";
export type { BlockEditorWorkspaceProps } from "./workspace/types";
export { createBlockEditor, createBlockEditorPreset } from "./embedded/preset";
export type { BlockEditorInstance, BlockEditorOptions, BlockEditorPresetOptions, BlockEditorLocale } from "@quirekit/block-editor/controls";
export { mountBlockTaskCheckbox } from "./workspace/task";
