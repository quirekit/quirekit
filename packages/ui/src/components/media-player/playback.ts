import type { QuireKitMediaPlaybackState } from "./types";

const events = ["loadedmetadata", "durationchange", "timeupdate", "play", "playing", "pause", "ended",
  "waiting", "canplay", "volumechange", "ratechange", "error"];

/** @returns Initial observations before a resource has provided metadata. */
export function initialMediaState(): QuireKitMediaPlaybackState {
  return { playing: false, pending: false, waiting: false, ended: false, time: 0, duration: 0, volume: 1, muted: false, rate: 1, error: null };
}

/**
 * Owns one native resource. Both renderers derive state from native events and
 * invalidate pending play requests whenever the resource or user intent changes.
 * @param notify - Receives each distinct snapshot.
 * @returns Attachment lifecycle and guarded playback actions.
 */
export function createMediaPlayback(notify: (state: QuireKitMediaPlaybackState) => void) {
  let current: HTMLMediaElement | null = null;
  let state = initialMediaState();
  let generation = 0;

  /** @param next - Complete observation to publish if any field changed. */
  function publish(next: QuireKitMediaPlaybackState): void {
    if ((Object.keys(next) as (keyof QuireKitMediaPlaybackState)[]).every(key => state[key] === next[key])) return;
    state = next;
    notify(next);
  }

  /** @param changes - Event or request state to merge with observed native properties. */
  function sync(changes: Partial<QuireKitMediaPlaybackState> = {}): void {
    if (!current) return;
    publish({
      ...state,
      playing: !current.paused && !current.ended,
      ended: current.ended,
      time: Number.isFinite(current.currentTime) ? current.currentTime : 0,
      duration: Number.isFinite(current.duration) ? Math.max(0, current.duration) : 0,
      volume: current.volume,
      muted: current.muted,
      rate: current.playbackRate,
      ...changes
    });
  }

  /** @param event - Notification from the currently attached native resource. */
  function observe(event: Event): void {
    if (event.currentTarget !== current) return;
    if (event.type === "error") sync({ error: "load", playing: false, pending: false, waiting: false });
    else if (event.type === "waiting") sync({ waiting: true });
    else if (event.type === "canplay") sync({ waiting: false });
    else if (["playing", "pause", "ended"].includes(event.type)) sync({ waiting: false, pending: false });
    else sync();
  }

  /** Detach listeners before pausing or releasing the native decoder. */
  function release(): void {
    generation++;
    if (!current) return;
    const media = current;
    current = null;
    events.forEach(name => media.removeEventListener(name, observe));
    media.pause();
    media.removeAttribute("src");
    media.load();
  }

  /** @param media - Newly mounted resource, keyed by source and kind. */
  function attach(media: HTMLMediaElement | null): void {
    release();
    publish(initialMediaState());
    current = media;
    if (!media) return;
    events.forEach(name => media.addEventListener(name, observe));
    sync();
  }

  /** @returns Completion of the current play, pause or cancellation request. */
  async function toggle(): Promise<void> {
    const media = current;
    if (!media) return;
    const request = ++generation;
    if (state.pending || !media.paused) {
      media.pause();
      sync({ pending: false, waiting: false });
      return;
    }
    sync({ error: null, pending: true });
    if (media.ended) media.currentTime = 0;
    try {
      await media.play();
    } catch (error) {
      if (request !== generation || current !== media) return;
      if (!(error instanceof Error) || error.name !== "AbortError") {
        sync({ error: error instanceof Error && error.name === "NotAllowedError" ? "blocked" : "load" });
      }
    }
    if (request === generation && current === media) sync({ pending: false });
  }

  /** @param seconds - Desired time in the current finite resource. */
  function seek(seconds: number): void {
    if (!current || !state.duration || !Number.isFinite(seconds)) return;
    current.currentTime = Math.max(0, Math.min(state.duration, seconds));
    sync();
  }

  /** @param volume - Native volume between zero and one. */
  function setVolume(volume: number): void {
    if (!current || !Number.isFinite(volume)) return;
    current.volume = Math.max(0, Math.min(1, volume));
    current.muted = false;
    sync();
  }

  /** Restore an audible level when unmuting a zero-volume player. */
  function toggleMute(): void {
    if (!current) return;
    if (current.muted || current.volume === 0) {
      current.muted = false;
      if (current.volume === 0) current.volume = 1;
    } else current.muted = true;
    sync();
  }

  /** @param rate - Playback multiplier, within the supported UI range. */
  function setRate(rate: number): void {
    if (!current || !Number.isFinite(rate) || rate < 0.5 || rate > 2) return;
    current.playbackRate = rate;
    sync();
  }

  /** Reload without autoplay after an error or a rejected user request. */
  function retry(): void {
    generation++;
    current?.pause();
    current?.load();
    sync({ error: null, pending: false, waiting: false });
  }

  return { attach, release, toggle, seek, setVolume, toggleMute, setRate, retry };
}
