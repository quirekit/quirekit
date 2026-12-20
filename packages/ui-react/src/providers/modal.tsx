import { createContext, useContext, useLayoutEffect, useState, type PropsWithChildren } from "react";
import { ModalOwner, Overlay } from "./context";

const Owner = createContext({ open: true, ready: true });

/** @returns Whether the surrounding modal has acquired focus and completed outside isolation. */
export function useModalOwner() {
  return useContext(Owner);
}

/** @param props - Visible state and physical child surfaces. @returns One readiness boundary per modal. */
export function ModalScope({ children, open }: PropsWithChildren<{ open: boolean }>) {
  const parent = useModalOwner();
  const visible = parent.open && open;
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    if (!visible) { setReady(false); return; }
    // A default-open child must move to its portal after Ark has isolated the owner.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setReady(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [visible]);
  return <ModalOwner.Provider value={true}><Owner.Provider value={{ open: visible, ready: visible && ready && parent.ready }}>
    <Overlay.Provider value={{}}>{children}</Overlay.Provider>
  </Owner.Provider></ModalOwner.Provider>;
}
