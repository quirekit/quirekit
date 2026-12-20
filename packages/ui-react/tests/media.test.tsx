// @vitest-environment happy-dom
import { act, StrictMode, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { QuireKitFileUploadCustomSlotProps } from "@quirekit/ui/shared";
import { QuireFileUpload, QuireFileUploadList, QuireMediaPlayer } from "../src/media";
import { QuireLocaleProvider } from "../src/providers/context";

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** @param tree - Media or upload subtree under test. @returns A committed English UI. */
async function render(tree: ReactNode) {
  await act(() => root.render(<StrictMode><QuireLocaleProvider locale="en">{tree}</QuireLocaleProvider></StrictMode>));
}

/** @param file - One local file. @returns A native picker or paste payload. */
function transfer(file: File) {
  const data = new DataTransfer();
  data.items.add(file);
  return data;
}

/** @param file - Selected file. @returns Completion of the native input update. */
async function choose(file: File) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
  await act(() => {
    input.files = transfer(file).files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

test.each([true, false])("upload retains the entire selection when prior rejection clears, controlled=%s", async controlled => {
  const changes = vi.fn();
  const rejected = vi.fn();
  /** @returns The host accepting controlled updates or delegating selection to Ark. */
  function Form() {
    const [files, setFiles] = useState<File[]>([]);
    return <form><QuireFileUpload label="Attachments" name="files" multiple required accept="text/plain"
      maxFiles={2} maxFileSize={4096} onFileChange={changes} onFileReject={rejected}
      {...(controlled && { value: files, onValueChange: setFiles })} /></form>;
  }
  await render(<Form />);
  expect(host.textContent).toContain("Choose files");
  expect(host.textContent).toContain("4 KB");
  const first = new File(["first"], "a.txt", { type: "text/plain" });
  const second = new File(["second"], "b.txt", { type: "text/plain" });
  await choose(first);
  await choose(new File(["wrong"], "bad.png", { type: "image/png" }));
  expect(host.querySelector(".qk-file-upload__rejection-message")?.textContent).toBe("Unsupported file type");
  expect(rejected).toHaveBeenCalled();
  await choose(second);
  expect(host.querySelector(".qk-file-upload__rejection")).toBeNull();
  expect(changes).toHaveBeenLastCalledWith({ acceptedFiles: [first, second], rejectedFiles: [] });
  expect(host.querySelectorAll(".qk-file-upload__item")).toHaveLength(2);
  const form = host.querySelector("form")!;
  expect(new FormData(form).getAll("files").map(file => (file as File).name)).toEqual(["a.txt", "b.txt"]);
  await act(() => host.querySelector<HTMLButtonElement>(".qk-file-upload__clear")!.click());
  expect(host.querySelector("input")?.files).toHaveLength(0);
});

test("custom upload layout shares validation, native submission and read-only protection", async () => {
  const initial = new File(["a"], "a.txt", { type: "text/plain" });
  const next = new File(["b"], "b.txt", { type: "text/plain" });
  let scope!: QuireKitFileUploadCustomSlotProps;
  const remove = vi.fn();
  const changes = vi.fn();
  /** @param readOnly - Host edit policy. @returns One canonical input with a custom compact list. */
  function form(readOnly: boolean) {
    return <form><QuireFileUpload label="Attachments" name="files" defaultFiles={[initial]} readOnly={readOnly} multiple
      maxFiles={2} accept="text/plain" onFileChange={changes}>
      {context => { scope = context; return <QuireFileUploadList onRemove={remove} layout="compact" showRejections={false} />; }}
    </QuireFileUpload></form>;
  }
  await render(form(false));
  expect(host.querySelectorAll('input[type="file"]')).toHaveLength(1);
  expect(host.querySelector(".qk-file-upload__dropzone")).toBeNull();
  expect(host.querySelector("input")!.files?.[0]?.name).toBe("a.txt");
  await act(() => { expect(scope.addTransferFiles(transfer(initial))).toBe(true); });
  expect(changes.mock.lastCall![0].rejectedFiles[0].errors).toContain("FILE_EXISTS");
  expect(host.querySelector(".qk-file-upload__rejection")).toBeNull();
  await act(() => { expect(scope.addTransferFiles(transfer(next))).toBe(true); });
  expect(scope.acceptedFiles).toEqual([initial, next]);
  await act(() => host.querySelector("button")!.click());
  expect(remove).toHaveBeenCalledExactlyOnceWith(initial);
  expect(scope.acceptedFiles).toEqual([next]);
  await render(form(true));
  expect(scope.addTransferFiles(transfer(initial))).toBe(false);
  expect(host.querySelector("button")?.disabled).toBe(true);
});

test("controlled file changes update the native form independently of the filename", async () => {
  const first = new File(["a"], "same.txt", { lastModified: 10 });
  const second = new File(["b"], "same.txt", { lastModified: 20 });
  await render(<QuireFileUpload label="Document" value={[first]} />);
  const input = host.querySelector("input")!;
  expect(input.files?.[0]).toBe(first);
  await render(<QuireFileUpload label="Document" value={[second]} />);
  expect(input.files?.[0]).toBe(second);
  await render(<QuireFileUpload label="Document" value={[]} />);
  expect(input.files).toHaveLength(0);
});

test("native media events own duration, status, volume and repeated playback requests", async () => {
  const changed = vi.fn();
  await render(<QuireMediaPlayer src="/sample.mp3" title="Sample" onStateChange={changed} />);
  const audio = host.querySelector("audio")!;
  expect(audio.getAttribute("src")).toBe("/sample.mp3");
  Object.defineProperty(audio, "duration", { value: 125 });
  await act(() => { audio.currentTime = 61; audio.dispatchEvent(new Event("loadedmetadata")); });
  expect(host.querySelector(".qk-media-player__time")?.textContent).toBe("1:01 / 2:05");
  expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ duration: 125, time: 61 }));
  await act(() => { audio.dispatchEvent(new Event("waiting")); });
  expect(host.querySelector(".qk-media-player__status")?.textContent).toContain("Buffering");
  await act(() => { audio.dispatchEvent(new Event("canplay")); });
  expect(host.querySelector(".qk-media-player__status")).toBeNull();
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Volume"]')!.click());
  const mute = host.querySelector<HTMLButtonElement>('[aria-label="Mute"]')!;
  await act(() => mute.click());
  expect(audio.muted).toBe(true);
  expect(mute.getAttribute("aria-pressed")).toBe("true");
});

test("blocked playback can be retried and a replaced source cannot leave late errors", async () => {
  await render(<QuireMediaPlayer title="Audio" src="/a.mp3" />);
  const old = host.querySelector("audio")!;
  const play = vi.spyOn(old, "play").mockRejectedValueOnce(new DOMException("Denied", "NotAllowedError"));
  const load = vi.spyOn(old, "load").mockImplementation(() => {});
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Play"]')!.click());
  expect(host.querySelector(".qk-media-player")?.getAttribute("data-error")).toBe("blocked");
  await act(() => host.querySelector<HTMLButtonElement>(".qk-media-player__status button")!.click());
  expect(load).toHaveBeenCalledOnce();
  let reject!: (error: Error) => void;
  play.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
  await act(() => host.querySelector<HTMLButtonElement>('[aria-label="Play"]')!.click());
  expect(host.querySelector('[aria-label="Pause"]')).toBeTruthy();
  await render(<QuireMediaPlayer title="Video" kind="video" src="/b.mp4" poster="/b.png" />);
  await act(async () => { reject(new Error("Old source")); old.dispatchEvent(new Event("error")); });
  expect(old.hasAttribute("src")).toBe(false);
  expect(host.querySelector("video")?.getAttribute("poster")).toBe("/b.png");
  expect(host.querySelector(".qk-media-player__status")).toBeNull();
});

test("the server renders native labelled media with no autoplay or fullscreen assumption", () => {
  const html = renderToStaticMarkup(<QuireMediaPlayer kind="video" src="/b.mp4" title="Film" />);
  expect(html).toContain("<video");
  expect(html).toContain('aria-label="Film"');
  expect(html).not.toContain("autoplay");
  expect(html).not.toContain("qk-media-player__fullscreen");
});

test("player exposes its native root during the parent layout effect", async () => {
  const observe = vi.fn();
  /** @returns A host measuring its player immediately after mounting. */
  function Host() {
    const player = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { observe(player.current); }, []);
    return <QuireMediaPlayer ref={player} src="/track.mp3" title="Track" />;
  }
  await render(<Host />);
  expect(observe.mock.calls[0]?.[0]).toBe(host.querySelector(".qk-media-player"));
});
