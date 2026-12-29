import { useQuireKitLocale } from "@quirekit/ui/vue";
import { quireAiProviderText } from "./text";

/** @returns Localized settings labels using the dialog's own locale provider. */
export function useProviderText(): ReturnType<typeof quireAiProviderText> {
  const locale = useQuireKitLocale();
  return (key, value) => quireAiProviderText(locale.value)(key, value);
}
