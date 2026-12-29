import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { createQuireAiDocumentSession, resolveQuireAiModelConnection } from "@quirekit/ai-assistant/headless";
import { QuireThemeProvider, useQuireKitTheme, defaultTheme, QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import type { AiChatController } from "@quirekit/ai-chat/session";
import { AiDocumentHost } from "./host";
import { AiChatWorkspace } from "../workspace";
import type { AiDocumentAssistantProps, AiWorkspaceAssistantProps } from "./types";

/**
 * @param props - A stable document factory for one open editor, plus live host presentation.
 * @returns A document-bound workspace. Closing or resizing the host need not terminate the session.
 */
export function AiDocumentAssistant(props: AiDocumentAssistantProps | AiWorkspaceAssistantProps) {
  const [owner, mount] = useState<HTMLDivElement | null>(null);
  const ownerDocument = props.ownerDocument ?? owner?.ownerDocument;
  const storage = props.host?.storage ?? props.storage ?? ownerDocument?.defaultView?.localStorage;
  return <div className="qk-ai-document-panel qk-layout-column qk-layout-fill" ref={mount}>
    {owner && ownerDocument && storage && (props.host || props.connection || props.settings
      ? <Conversation {...props} panel={owner} ownerDocument={ownerDocument} storage={storage}/>
      : <AiDocumentHost ownerDocument={ownerDocument} storage={storage} defaultHostUrl={props.defaultHostUrl} locale={props.locale}>
        {host => <Conversation {...props} panel={owner} host={host} ownerDocument={ownerDocument} storage={storage}/>}
      </AiDocumentHost>)}
  </div>;
}

/** @param props - Resolved editor and provider. @returns A retained conversation bound to a single SDK. */
function Conversation(props: (AiDocumentAssistantProps | AiWorkspaceAssistantProps) & { panel:HTMLElement;ownerDocument:Document;storage:Storage }) {
  const [binding,attach] = useState<{owner:object;controller:AiChatController;ask:(text:string)=>Promise<boolean>}>();
  const [error, report] = useState("");
  const factory = "createWorkspace" in props ? props.createWorkspace : props.createDocument;
  // A host can replace the SDK and its registration callback in one render. Do not
  // expose the preceding controller between that commit and passive cleanup.
  const inheritedTheme = useQuireKitTheme();
  const owner = useMemo(() => ({}), [factory, props.connection, props.storage, props.ownerDocument, props.settings, props.host,
    props.documentKey, props.conversationDatabase?.database, props.conversationDatabase?.factory]);
  const current = binding?.owner === owner ? binding : undefined;
  const en = props.locale === "en";
  useEffect(() => {
    const settings = props.host?.settings ?? props.settings;
    report("");
    const session = createQuireAiDocumentSession({
      ...props, settings,
      connection: props.host?.connection ?? props.connection ?? (() => {
        const config = settings?.connection;
        return resolveQuireAiModelConnection({
          ...(config?.mode === "host" && { hostUrl: config.hostUrl }),
          ...(config?.mode === "browser" && { browserCatalog: config.catalog })
        });
      }),
      onError: reason => {
        report(reason instanceof Error ? reason.message : String(reason));
        props.onError?.(reason);
      }
    }, next => {
      // Reconnecting the provider replaces the controller without replacing the whole session.
      let connected = true;
      attach({owner,controller:next,ask:text => connected ? session.ask(text) : Promise.resolve(false)});
      return () => {connected = false; attach(undefined);};
    });
    props.host?.mounted.add(session.reconnect);
    return () => {
      props.host?.mounted.delete(session.reconnect);
      session.destroy();
    };
  }, [owner]);
  const {onAskReady,panel} = props;
  useLayoutEffect(() => {
    if (!current || !onAskReady) return;
    let active = true;
    onAskReady(text => active && panel.isConnected && !panel.closest("[hidden]") ? current.ask(text) : Promise.resolve(false));
    return () => {active = false;onAskReady(undefined);};
  },[current,onAskReady,panel]);
  return current ? <QuireThemeProvider theme={props.theme ?? inheritedTheme ?? defaultTheme}>
    <AiChatWorkspace operationResult={props.operationResult} controller={current.controller} locale={props.locale} onClose={props.onClose}
      layout={props.layout} layouts={props.layouts} onLayoutChange={props.onLayoutChange}/>
  </QuireThemeProvider>
    : <div className="qk-layout-spread">
      {error ? <span role="alert">{error}</span> : <span role="status">{en ? "Loading…" : "加载中…"}</span>}
      <QuireIconButton label={en ? "Close" : "关闭"} onClick={props.onClose}><QuireIcon name="close"/></QuireIconButton>
    </div>;
}
