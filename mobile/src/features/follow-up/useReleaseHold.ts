import { useRef, useState } from "react";
import { Alert } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { followUpService } from "@/api/followup.service";
import { queryKeys } from "@/hooks/useQueryKeys";

export async function releaseHold(id: string, consultationId: string) {
  const find = async () => (await followUpService.getMyFollowUps()).find(row => row.id === id);
  const current = await find();
  if (!current || current.status !== "BOOKED" || current.consultationId !== consultationId ||
      current.requiresAdminReview || current.originConsultationId === consultationId ||
      !current.holdExpiresAt || Date.parse(current.holdExpiresAt) <= Date.now()) return "changed";
  try {
    await followUpService.releaseFollowUpSlot(id, consultationId);
  } catch {
    // A timeout can occur after Core commits. Read the actual state before offering a retry.
  }
  const refreshed = await find();
  if (!refreshed || refreshed.originConsultationId !== current.originConsultationId ||
      refreshed.status !== "ISSUED" || refreshed.consultationId) return "changed";
  return refreshed.requiresAdminReview ? "review" : "released";
}

export function useReleaseHold() {
  const client = useQueryClient();
  const busy = useRef(false);
  const [releasing, setReleasing] = useState(false);

  async function submit(id: string, consultationId: string) {
    if (busy.current) return;
    busy.current = true;
    setReleasing(true);
    try {
      const result = await releaseHold(id, consultationId);
      if (result === "review") {
        Alert.alert("Slot dilepas", "Rekomendasi perlu ditinjau admin sebelum Anda dapat memilih jadwal lagi.");
      } else if (result === "changed") {
        Alert.alert("Status jadwal berubah", "Periksa kembali jadwal dan pembayaran Anda.");
      } else {
        Alert.alert("Slot dilepas", "Anda dapat memilih jadwal lain selama rekomendasi berlaku.");
      }
    } catch {
      Alert.alert("Status belum terkonfirmasi", "Periksa kembali jadwal saat koneksi tersedia.");
    } finally {
      await Promise.all([queryKeys.followUps.all, queryKeys.consultations.all].map(queryKey =>
        client.invalidateQueries({ queryKey })));
      busy.current = false;
      setReleasing(false);
    }
  }

  function confirmRelease(id: string, consultationId: string) {
    if (busy.current) return;
    Alert.alert("Lepas jadwal sementara?", "Pesanan sesi ini akan dibatalkan. Jika sudah membayar, tunggu konfirmasi pembayaran.", [
      { text: "Kembali", style: "cancel" },
      { text: "Lepas jadwal", style: "destructive", onPress: () => void submit(id, consultationId) },
    ]);
  }

  return { releasing, confirmRelease };
}
