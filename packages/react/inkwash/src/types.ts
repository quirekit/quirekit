import type { InkViewTarget, InkWashController, InkWashHostOptions } from "@quirekit/inkwash";

/** View orientation exposed independently of the WebGL lifetime. */
export interface InkWashHandle {
  /** @param target - Destination in scene coordinates. */ setView(target: InkViewTarget): void;
  /** @returns Current camera or null while unavailable. */ getView(): ReturnType<InkWashController["getView"]> | null;
}

/** Scene and host theme options. */
export interface InkWashProps extends InkWashHostOptions {
  /** Optional styling hook. */ className?: string;
}
