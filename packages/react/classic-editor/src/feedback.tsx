import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import {
  observeClassicTaskNotice, type ClassicTaskNotice,
  classicEditorOperationFeedbackEvent, resolveBuiltinClassicEditorMessage,
  type ClassicEditorOperationFeedbackDetail, type ClassicEditorTaskFeedbackRuntime
} from "@quirekit/classic-editor/shared";

const icons = { progress: "loaderCircle", success: "circleCheck", info: "circleInfo", warning: "triangleAlert", error: "circleX" };

/**
 * @param props - Mounted workspace and optional desktop status area.
 * @returns A task receipt or the latest operation announcement in the shared Classic chrome.
 */
export function OperationFeedback({ root, tasks, host, en }: {
  root: HTMLElement; tasks: ClassicEditorTaskFeedbackRuntime; host: HTMLElement | null; en: boolean;
}) {
  const [notice, show] = useState<ClassicEditorOperationFeedbackDetail>();
  useLayoutEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<ClassicEditorOperationFeedbackDetail>).detail;
      if (detail) show(current => current?.tone === "progress" || current?.tone === "error" ? current : detail);
    };
    root.addEventListener(classicEditorOperationFeedbackEvent, receive);
    return () => root.removeEventListener(classicEditorOperationFeedbackEvent, receive);
  }, [root]);
  useLayoutEffect(() => {
    if (!notice) return;
    const delay = notice.autoDismissMs ?? (notice.tone === "info" || notice.tone === "success" ? 4000 : 0);
    if (!delay) return;
    const timer = setTimeout(() => show(undefined), delay);
    return () => clearTimeout(timer);
  }, [notice]);
  const task = <TaskFeedback tasks={tasks} en={en}/>;
  if (!notice) return <>{task}</>;
  const dismissible = notice.tone === "error" || notice.tone === "warning";
  const status = host && !dismissible;
  const content = <section className="qk-classic-editor__operation-notice qk-classic-editor__document-service-feedback"
    data-tone={notice.tone} data-placement={status ? "status" : "inline"} data-qk-operation-status={status ? "" : undefined}>
    <QuireIcon className="qk-classic-editor__operation-notice-icon" name={icons[notice.tone]} size={16} aria-hidden="true"/>
    <div className="qk-classic-editor__operation-notice-body" role={notice.tone === "error" ? "alert" : "status"}>
      <div className="qk-classic-editor__operation-notice-heading">
        <strong>{notice.title}</strong>
        {notice.summary && <span className="qk-classic-editor__operation-notice-file" title={notice.summary}>{notice.summary}</span>}
      </div>
      {notice.description && <p>{notice.description}</p>}
    </div>
    {dismissible && <div className="qk-classic-editor__operation-notice-actions">
      <QuireIconButton inline className="qk-panel-close" label={resolveBuiltinClassicEditorMessage(en ? "en" : "zh-CN", "close")} onClick={() => show(undefined)}>
        <QuireIcon name="close" size={16}/>
      </QuireIconButton>
    </div>}
  </section>;
  return <>{task}{status ? createPortal(content, host) : content}</>;
}

/**
 * @param props - Per-editor task owner and active product language.
 * @returns The shared queue's first actionable notice.
 */
function TaskFeedback({ tasks, en }: { tasks: ClassicEditorTaskFeedbackRuntime; en: boolean }) {
  const [notice, show] = useState<ClassicTaskNotice>();
  useLayoutEffect(() => observeClassicTaskNotice(tasks, en ? "en" : "zh-CN", show), [tasks, en]);
  if (!notice) return null;
  return <section key={notice.generation} className="qk-classic-editor__operation-notice"
    data-qk-task-feedback="" data-placement="inline" data-tone={notice.tone}>
    <QuireIcon className="qk-classic-editor__operation-notice-icon" name={notice.icon} size={16} aria-hidden="true"/>
    <div className="qk-classic-editor__operation-notice-body" role={notice.role}>
      <div className="qk-classic-editor__operation-notice-heading">
        <strong>{notice.label}</strong>
        {notice.status && <span>{notice.status}</span>}
      </div>
      {notice.description && <p>{notice.description}</p>}
    </div>
    <div className="qk-classic-editor__operation-notice-actions">
      {notice.retry && <QuireButton size="xs" variant="outline" onClick={notice.retry}>{notice.retryLabel}</QuireButton>}
      <QuireIconButton inline className="qk-panel-close" label={notice.closeLabel} onClick={notice.dismiss}>
        <QuireIcon name="close" size={16}/>
      </QuireIconButton>
    </div>
  </section>;
}
