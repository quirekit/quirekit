/** @returns Control to input and cancellation handlers, including when animation frames are suspended. */
export function resumeNumberTask(): Promise<void> {
  return new Promise<void>(resolve => {
    if (typeof MessageChannel === "undefined") { setTimeout(resolve, 0); return; }
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      channel.port2.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}
