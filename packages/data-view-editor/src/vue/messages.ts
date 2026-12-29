import { computed } from "vue";
import { useQuireKitLocale } from "@quirekit/ui/vue";
import { dataViewMessages } from "../controls/messages";

/** @returns The current interface language without subscribing to document edits. */
export function useDataViewMessages() {
  const locale = useQuireKitLocale();
  return computed(() => dataViewMessages(locale.value.startsWith("en")));
}
