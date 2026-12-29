import { useState } from "react";
import { ReactComponentViewRenderer, ReactNodeViewRenderer, type ReactNodeViewComponentProps } from "@quirekit/msfe-react";
import { QuireButton, QuireCheckbox, QuireEmojiPicker, QuireIcon, QuireIconButton,
  QuirePopoverRoot, QuirePopoverContent, QuirePopoverTrigger, QuireProseImage } from "@quirekit/ui-react";
import type { ContainerControlProps, PreviewControlProps } from "@quirekit/msfe-markdown-extras";
import type { MdHighlightIconProps } from "@quirekit/md-editor";
import type { HeadingFoldControlProps, TaskAttributes, ImageSource, MsfeImageResource } from "@quirekit/md-editor/controls";
import { CodeHeader } from "./code";
import { useMdControls } from "./context";

/** @param props - Mapped task source. @returns One controlled marker with the public checkbox semantics. */
function Task({ nodeView }: ReactNodeViewComponentProps<TaskAttributes>) {
  const { text } = useMdControls();
  return <QuireCheckbox className="qk-prose-task-marker" label={text.taskLabel} data-qk-not-prose readOnly={nodeView.readOnly}
    checked={nodeView.attrs.checked} onCheckedChange={value => nodeView.updateAttributes({ checked: value === true })}>
    <span className="sr-only">{text.taskLabel}</span>
  </QuireCheckbox>;
}

/** @param props - Image and resolved storage handle. @returns The same prose image as the reader. */
function Image({ nodeView }: ReactNodeViewComponentProps<ImageSource, MsfeImageResource>) {
  const { text } = useMdControls();
  return <span className="md-image inline-flex max-w-full items-start gap-qk-inline" data-md-object="image" data-qk-not-prose data-qk-not-typography>
    {nodeView.resource ? <QuireProseImage src={nodeView.resource.url} alt={nodeView.attrs.alt}
      title={nodeView.attrs.title ?? ""} preview={false} className="min-w-0"
      placeholder={<span className="sr-only">{text.imageLoading}</span>}
      renderError={({ retry }) => <><span>{text.imageError}</span><QuireButton variant="outline" onClick={retry}>{text.imageRetry}</QuireButton></>} />
      : <span role="status">{nodeView.status === "error" ? text.imageError : text.imageLoading}</span>}
  </span>;
}

/** @param props - Fold capability. @returns A source-neutral heading toggle. */
function Heading({ view }: { view: HeadingFoldControlProps }) {
  return <span className="msfe-heading-toggle" data-qk-not-prose>
    <QuireIconButton label={view.label} aria-expanded={view.expanded} size="xs" variant="ghost" onClick={view.toggle}>
      <QuireIcon name={view.expanded ? "triangleDown" : "triangleRight"} size={16} />
    </QuireIconButton>
  </span>;
}

/** @param props - Container state. @returns A details toggle that preserves Markdown. */
function Disclosure({ view }: { view: ContainerControlProps }) {
  return <QuireIconButton label={view.label} aria-expanded={view.expanded} size="sm" variant="ghost" data-qk-not-prose onClick={view.toggle}>
    <QuireIcon name={view.expanded ? "chevronDown" : "chevronRight"} />
  </QuireIconButton>;
}

/** @param props - Existing emoji and guarded source command. @returns A static icon or the component-library picker. */
function Highlight({ view }: { view: MdHighlightIconProps }) {
  const [open, setOpen] = useState(false);
  return !view.editable ? <span className="qk-prose-highlight-icon" role="img" aria-label={view.label}>{view.emoji}</span>
    : <QuirePopoverRoot open={open} onOpenChange={setOpen} placement="bottom-start">
      <QuirePopoverTrigger asChild><QuireButton size="xs" variant="ghost" color="neutral" className="qk-prose-highlight-icon"
        aria-label={view.label} data-qk-not-prose data-md-highlight-icon>{view.emoji}</QuireButton></QuirePopoverTrigger>
      {open && <QuirePopoverContent width="auto" padding="none" showArrow={false} aria-label={view.label}>
        <QuireEmojiPicker onSelect={item => { if (view.change(item.value)) setOpen(false); }} />
      </QuirePopoverContent>}
    </QuirePopoverRoot>;
}

/** @param props - Preview lifecycle. @returns Status and a real retry for failed renderers. */
function Preview({ view }: { view: PreviewControlProps }) {
  const { text } = useMdControls();
  return view.status === "ready" ? null : <span className="inline-flex items-center gap-qk-inline" data-qk-not-prose>
    <span role="status" className="qk-type-helper text-qk-text-secondary">{view.status === "error" ? text.failedPreview : text.loadingPreview}</span>
    {view.status === "error" && <QuireButton variant="text" size="sm" onClick={view.retry}>{text.retryPreview}</QuireButton>}
  </span>;
}

export const reactControls = {
  heading: ReactComponentViewRenderer(Heading), task: ReactNodeViewRenderer(Task),
  code: ReactNodeViewRenderer(CodeHeader), image: ReactNodeViewRenderer(Image),
  disclosure: ReactComponentViewRenderer(Disclosure), highlight: ReactComponentViewRenderer(Highlight),
  preview: ReactComponentViewRenderer(Preview),
};
