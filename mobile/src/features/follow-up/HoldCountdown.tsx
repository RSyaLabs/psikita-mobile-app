import React, { useEffect, useState } from "react";
import { Text } from "react-native";
import { useIsFocused } from "@react-navigation/native";

export function useHoldClock(deadline: number) {
  const focused = useIsFocused();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!focused || !Number.isFinite(deadline)) return;
    setNow(Date.now());
    if (Date.now() >= deadline) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [focused, deadline]);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function HoldCountdown({ seconds }: { seconds: number }) {
  const minutes = Math.floor(seconds / 60);
  const remaining = minutes >= 60
    ? `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`
    : `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <Text accessibilityRole="timer">
      {seconds > 0
        ? `Sisa waktu pembayaran ${remaining}`
        : "Waktu pemesanan habis. Periksa kembali jadwal di riwayat."}
    </Text>
  );
}
