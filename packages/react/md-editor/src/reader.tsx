import { createElement, type ReactNode, useMemo } from "react";
import { QuireMarkdown } from "@quirekit/incremark-react";
import { mdProseOptions } from "@quirekit/md-editor";
import { createMdProductReader } from "@quirekit/md-editor/controls";
import type { MdProseProps } from "./types";

const reading = createMdProductReader<ReactNode>((tag,{class:className,...properties},...children) =>
  createElement(tag, {...properties, className}, ...children));

/** @param props - Authoritative Markdown or existing parse state. @returns Shared semantic reading projection. */
export function MdProse(props: MdProseProps) {
  const options = useMemo(() => props.state || props.options?.preset !== undefined ? props.options
    : { ...props.options, ...mdProseOptions(props.options) }, [!!props.state, props.options]);
  return <QuireMarkdown {...props} options={options} {...!props.renderNode && {renderNode:reading.renderNode, renderNodeKey:reading.renderNodeKey}} />;
}
