import { useRef } from "react";

// Keyboard submit and a tap may arrive before the mutation's pending render.
export function useExclusiveAction(action: () => Promise<void>) {
  const busy = useRef(false);
  return async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await action();
    } finally {
      busy.current = false;
    }
  };
}
