import { createMediaPlayback, initialMediaState } from "@quirekit/ui/shared";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { QuireOverlayProvider, useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { PlayerAction, PlayerOptions, Seek } from "./controls";
import { useFullscreen } from "./fullscreen";
import type { QuireMediaPlayerProps } from "./types";

/** @param props - Resource and observation callback. @returns One accessible player with owned native controls. */
export const QuireMediaPlayer = /* @__PURE__ */ withRef(function QuireMediaPlayer({ src, title, kind = "audio", poster, preload = "metadata", onStateChange,
  ref, className, onKeyDown, ...rest }: QuireMediaPlayerProps) {
  const text = useQuireKitMessages("mediaPlayer");
  const container = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  // Host measurement can run before the portal and fullscreen effects receive their target.
  useImperativeHandle(ref, () => container.current!, []);
  useLayoutEffect(() => { setRoot(container.current); }, []);
  const media = useRef<HTMLMediaElement | null>(null);
  const [state, setState] = useState(initialMediaState);
  const [player] = useState(() => createMediaPlayback(setState));
  const previous = useRef(state);
  const fullscreen = useFullscreen(root);
  const video = kind === "video";
  const Media = kind;
  const playing = state.pending || state.playing;
  const playLabel = playing ? text.pause : state.ended ? text.replay : text.play;
  const playIcon = playing ? "pause" : state.ended ? "rotateCcw" : "play";
  useLayoutEffect(() => {
    const node = media.current;
    // React can replay the effect after release cleared src on the same node.
    if (node && node.getAttribute("src") !== src) node.setAttribute("src", src);
    player.attach(node);
    return player.release;
  }, [src, kind, player]);
  useEffect(() => {
    if (previous.current !== state) onStateChange?.({ ...state });
    previous.current = state;
  }, [state, onStateChange]);

  return <div {...rest} ref={container} className={cx("qk-media-player", className)} data-kind={kind}
    data-playing={state.playing} data-error={state.error || undefined} role="group" aria-label={title} data-qk-not-prose=""
    contentEditable={false} onKeyDown={event => { event.stopPropagation(); onKeyDown?.(event); }}>
    <QuireOverlayProvider {...(root && { target: root })} strategy="fixed">
      {video && <div className="qk-media-player__header">
        <QuireIcon name="video" /><span className="qk-media-player__title" title={title}>{title}</span>
      </div>}
      <div className={video ? "qk-media-player__stage" : "qk-media-player__audio-source"}>
        <Media key={kind + ":" + src} ref={(element: HTMLMediaElement | null) => { media.current = element; }}
          src={src} preload={preload} poster={video ? poster : undefined} playsInline className="qk-media-player__media" aria-label={title} />
        {video && !state.error && <button type="button" className="qk-media-player__picture-action" aria-label={playLabel}
          tabIndex={-1} onClick={player.toggle}>
          {!state.playing && <span className="qk-media-player__picture-icon"><QuireIcon name={playIcon} size={24} /></span>}
        </button>}
      </div>
      <div className="qk-media-player__body">
        {!video && <div className="qk-media-player__audio-heading">
          <span className="qk-media-player__title" title={title}>{title}</span>
        </div>}
        <div className="qk-media-player__controls">
          <PlayerAction label={playLabel} icon={playIcon} primary={!video} onClick={player.toggle} />
          <Seek player={player} state={state} />
          <PlayerOptions player={player} state={state} />
          {video && fullscreen.available && <PlayerAction className="qk-media-player__fullscreen"
            label={fullscreen.active ? text.exitFullscreen : text.fullscreen}
            icon={fullscreen.active ? "minimize" : "maximize"} onClick={fullscreen.toggle} />}
        </div>
        {(state.error || state.pending || state.waiting || fullscreen.failed) && <div className="qk-media-player__status" role="status">
          {state.error ? <>
            <QuireIcon name="circleInfo" /><span>{state.error === "blocked" ? text.blocked : text.failed}</span>
            <QuireButton variant="outline" size="xs" onClick={player.retry}>{text.retry}</QuireButton>
          </> : fullscreen.failed ? text.fullscreenFailed : text.loading}
        </div>}
      </div>
    </QuireOverlayProvider>
  </div>;
});
