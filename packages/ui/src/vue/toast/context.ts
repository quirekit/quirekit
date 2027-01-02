import type { InjectionKey } from "vue";
import type { QuireKitPersistentElement } from "../../components/toast/modal";

/** Elements the host keeps usable while the surrounding modal is open. */
export const persistentElementsKey: InjectionKey<() => readonly QuireKitPersistentElement[]> = Symbol("QuirePersistentElements");
