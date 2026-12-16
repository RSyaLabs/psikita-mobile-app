import { useIsFocused } from "@react-navigation/native";
import { focusManager } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

export function usePaymentPolling(paymentId: string | undefined, check: (options: { silent: boolean }) => Promise<void>) {
  const focused = useIsFocused();
  const current = useRef(check);
  current.current = check;
  useEffect(() => {
    if (!focused || !paymentId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let generation = 0;
    function restart() {
      clearTimeout(timer);
      const run = ++generation;
      if (!focusManager.isFocused()) return;
      let attempts = 0;
      async function poll() {
        await current.current({ silent: true });
        if (run !== generation) return;
        timer = setTimeout(poll, ++attempts < 5 ? 3500 : attempts < 15 ? 10000 : 30000);
      }
      void poll();
    }
    const unsubscribe = focusManager.subscribe(restart);
    restart();
    return () => {
      generation++;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [paymentId, focused]);
}
