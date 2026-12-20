import { Slider } from "@ark-ui/react/slider";
import { mediaTime } from "@quirekit/ui/shared";
import { useEffect, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { QuireSlider } from "../../fields/special/slider";
import { QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "../../popover/popover";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { QuireSelect } from "../../select/select";
import { QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "../../tooltip/tooltip";
import type { PlaybackControls, PlayerActionProps } from "./types";

const rates = [0.5, 0.75, 1, 1.25, 1.5, 2].map(value => ({ value: String(value), label: value + "×" }));

/** @param props - Action name, icon and optional popover binding. @returns A single keyboard target with a tooltip. */
export const PlayerAction = /* @__PURE__ */ withRef(function PlayerAction({ icon, label, primary, ...rest }: PlayerActionProps) {
  return <QuireTooltipRoot {...(rest.id && { triggerId: rest.id })}>
    <QuireTooltipTrigger asChild>
      <QuireIconButton {...rest} label={label} color={primary ? "primary" : "neutral"} variant={primary ? "solid" : "ghost"}
        size="sm" shape={primary ? "circle" : "rounded"}><QuireIcon name={icon} /></QuireIconButton>
    </QuireTooltipTrigger>
    <QuireTooltipContent content={label} />
  </QuireTooltipRoot>;
});

/** @param props - Resource duration and time. @returns A native-backed seek control with a transient drag position. */
export function Seek({ player, state: { time, duration, error } }: PlaybackControls) {
  const text = useQuireKitMessages("mediaPlayer");
  const [draft, setDraft] = useState<number | null>(null);
  const current = draft ?? time;
  useEffect(() => { setDraft(null); }, [duration]);
  return <div className="qk-media-player__timeline">
    <Slider.Root className="qk-media-player__seek" value={[current]} min={0} max={duration || 1}
      step={0.1} largeStep={5} disabled={error === "load" || !duration} thumbSize={{ width: 8, height: 8 }}
      onValueChange={details => setDraft(details.value[0] ?? 0)}
      onValueChangeEnd={details => { player.seek(details.value[0] ?? 0); setDraft(null); }}>
      <Slider.Control className="qk-slider__control">
        <Slider.Track className="qk-media-player__track"><Slider.Range className="qk-slider__range" /></Slider.Track>
        <Slider.Thumb index={0} className="qk-media-player__thumb" aria-label={text.seek}
          aria-valuetext={mediaTime(current) + " / " + mediaTime(duration)}>
          <Slider.HiddenInput />
        </Slider.Thumb>
      </Slider.Control>
    </Slider.Root>
    <span className="qk-media-player__time qk-steady-value" aria-hidden="true"
      data-widest={mediaTime(duration) + " / " + mediaTime(duration)}>
      {mediaTime(current)}<span> / {duration ? mediaTime(duration) : "--:--"}</span>
    </span>
  </div>;
}

/** @param props - Audio state and native commands. @returns Volume, mute and rate controls. */
export function PlayerOptions({ player, state: { volume, muted, rate } }: PlaybackControls) {
  const text = useQuireKitMessages("mediaPlayer");
  const silent = muted || !volume;
  const icon = silent ? "volumeX" : "volume2";
  return <div className="qk-media-player__options">
    <QuirePopoverRoot placement="top" aria-label={text.volume}>
      <QuirePopoverTrigger asChild><PlayerAction label={text.volume} icon={icon} /></QuirePopoverTrigger>
      <QuirePopoverContent className="qk-media-player__volume">
        <QuireSlider label={text.volume} value={[muted ? 0 : Math.round(volume * 100)]} unit="%"
          onValueChange={values => player.setVolume((values[0] ?? 0) / 100)} />
        <QuireIconButton label={silent ? text.unmute : text.mute} aria-pressed={silent} onClick={player.toggleMute}>
          <QuireIcon name={icon} />
        </QuireIconButton>
      </QuirePopoverContent>
    </QuirePopoverRoot>
    <QuireSelect label={text.speed} value={String(rate)} items={rates} variant="text" width="68px"
      contentWidth="96px" placement="top-end" onValueChange={next => player.setRate(Number(next))} />
  </div>;
}
