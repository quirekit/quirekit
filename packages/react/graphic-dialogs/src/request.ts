/**
 * A mounted dialog may release its target before its host unmounts. A host may
 * also cancel while the dialog module is still loading. Both own the same lease.
 * @param request - The document target and its original callbacks.
 * @returns The same draft fields with a single release for this opening.
 */
export function ownGraphicRequest<R extends {release():void}>(request:R): R {
  let released = false;
  return {
    ...request,
    /** Release before a synchronous focus change can trigger a second close. */
    release() {
      if (released) return;
      released = true;
      request.release();
    }
  };
}
