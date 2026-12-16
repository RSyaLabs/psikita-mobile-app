import React from "react";
import { ChevronLeft } from "lucide-react-native";
import { Alert, View, Text, Pressable, ScrollView, Switch } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { changePreference, loadPreferences, optionalInApp } from "@/features/notifications/service";

const labels = new Map([
  ["PAYMENT", "Pembayaran"], ["CONSULTATION", "Konsultasi"], ["CHAT", "Pesan"],
  ["ASSESSMENT", "Asesmen"], ["FINANCIAL", "Keuangan"], ["SYSTEM", "Akun dan layanan"],
  ["PROMOTION", "Promosi"], ["COMMUNITY", "Komunitas"],
]);

export function NotificationSettingsView({ onBack, practitioner, children }: {
  onBack: () => void;
  practitioner?: boolean;
  children?: React.ReactNode;
}) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["notificationPreferences", user?.id],
    enabled: Boolean(user?.id),
    queryFn: ({ signal }) => loadPreferences(signal),
    retry: false,
  });
  const update = useMutation({
    mutationFn: changePreference,
    onSettled: () => query.refetch(),
    onError: () => Alert.alert("Pengaturan belum tersimpan", "Silakan coba lagi."),
  });
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali"
        className="flex-row items-center gap-1 py-2 self-start"
        onPress={onBack}
      >
        <ChevronLeft size={20} color="#262130" />
        <Text className="text-base font-medium text-[#262130]">Kembali</Text>
      </Pressable>
      <Text className="text-xl font-bold">Pengaturan notifikasi</Text>
      {query.isLoading && <Text>Memuat pengaturan…</Text>}
      {query.isError && <Pressable onPress={() => void query.refetch()} className="py-3">
        <Text>Pengaturan belum tersedia. Coba lagi.</Text>
      </Pressable>}
      {query.data?.preferences.map(row => {
        const title = practitioner && row.category === "PRACTITIONER_VERIFICATION"
          ? "Verifikasi praktisi" : labels.get(row.category);
        if (!title) return null;
        return (
          <View key={row.category} className="bg-white rounded-xl p-4">
            <Text className="font-bold">{title}</Text>
            {(["pushEnabled", "inAppEnabled"] as const).map(field => {
              const locked = field === "inAppEnabled" && !optionalInApp.has(row.category);
              const label = field === "pushEnabled" ? "Di perangkat" : "Dalam aplikasi";
              return (
                <View key={field} className="flex-row items-center justify-between min-h-[48px]">
                  <Text>{label}{locked ? " (wajib)" : ""}</Text>
                  <Switch accessibilityLabel={title + " " + label} value={row[field]}
                    disabled={locked || update.isPending || query.isFetching || query.isError}
                    onValueChange={enabled => update.mutate({ category: row.category, field, enabled })} />
                </View>
              );
            })}
          </View>
        );
      })}
      {children}
    </ScrollView>
  );
}
