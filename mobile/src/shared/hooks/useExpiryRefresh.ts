import { useEffect, useState } from "react";
import { AppState } from "react-native";

// Long delays can exceed the native timer's signed 32-bit delay.
export function useExpiryRefresh(expiresAt?: string | null) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const expiry = Date.parse(expiresAt ?? "");
    if (!Number.isFinite(expiry)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function check() {
      clearTimeout(timer);
      const delay = expiry - Date.now();
      if (delay <= 0) refresh(value => value + 1);
      else timer = setTimeout(check, Math.min(delay, 2_147_483_647));
    }
    check();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") check();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, [expiresAt]);
}
