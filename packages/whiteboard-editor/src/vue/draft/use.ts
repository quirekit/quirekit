import { computed, shallowRef } from "vue";
import { createWhiteboardRecovery, whiteboardDraftMessage } from "../../draft/workspace";
import type { WhiteboardRecoveryState } from "../../draft/types";
import { useWhiteboardMessages } from "../messages";
import type { DraftWorkspaceOptions } from "./types";

/** @param options - View bindings. @returns Reactive projection of the shared recovery lifecycle. */
export function useWhiteboardDraft(options: DraftWorkspaceOptions) {
  const { locale } = useWhiteboardMessages();
  const model = shallowRef<WhiteboardRecoveryState>();
  const owner = createWhiteboardRecovery({ runtime: () => options.runtime.value, readOnly: options.readOnly, changed: options.changed,
    notify: snapshot => { model.value = snapshot; } });
  return {
    ...owner,
    state:computed(() => model.value?.state),
    error:computed(() => model.value?.error),
    blocked:computed(() => !!model.value?.blocked),
    working:computed(() => !!model.value?.working),
    message:computed(() => whiteboardDraftMessage(model.value?.state,locale.value)),
    download:() => owner.download(locale.value)
  };
}
