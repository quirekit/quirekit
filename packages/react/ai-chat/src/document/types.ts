import type { ReactNode } from "react";
import type { AiChatLayout, AiChatLocale } from "@quirekit/ai-chat/session";
import type { createQuireAiProviderHost, QuireAiDocumentPanelOptions, QuireAiProviderHostOptions, QuireAiWorkspaceSessionOptions } from "@quirekit/ai-assistant/headless";

/** Editor-supplied document boundary with optional host-owned connection or local provider settings. */
export interface AiDocumentAssistantProps extends Omit<QuireAiDocumentPanelOptions, "ownerDocument" | "connection" | "storage"> {
  /** Receive a request sender while the document session is attached. Its lifetime ends on detach.
   * @param ask - Active request sender, or undefined to release it. */
  onAskReady?: (ask:((text:string)=>Promise<boolean>)|undefined)=>void;
  /** Use one provider and one settings panel for multiple conversations. */
  host?: ReturnType<typeof createQuireAiProviderHost>;
  /** Actual layout accepted by the host. */
  layout?: AiChatLayout | undefined;
  /** Page owning the editor, inferred from the mount when omitted. */
  ownerDocument?: Document;
  /** Persisted preference store. Defaults to the owning window's local storage. */
  storage?: Storage;
  /** Host-owned model connection. Omit to use the standard local settings dialog. */
  connection?: QuireAiDocumentPanelOptions["connection"];
  /** Optional fallback service used only when the person has not configured a connection. */
  defaultHostUrl?: string;
}

/** Shared native model host for a document and its scoped tasks. */
export interface AiDocumentHostProps extends QuireAiProviderHostOptions {
  /** Default interface language. */
  locale: AiChatLocale;
  /** @param host - Editor's model authority. @returns The native document surface. */
  children: (host: ReturnType<typeof createQuireAiProviderHost>) => ReactNode;
}

/** Product with specialized document, responder or review ports, such as Classic. */
export interface AiWorkspaceAssistantProps extends Omit<AiDocumentAssistantProps, "createDocument" | "maxModelTurns"> {
  /** Factory for the application's existing headless workspace. */
  createWorkspace: QuireAiWorkspaceSessionOptions["createWorkspace"];
}
