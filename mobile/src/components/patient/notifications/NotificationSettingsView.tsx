import React from "react";
import { ChevronLeft } from "lucide-react-native";
import { Alert, AppState, Linking, PermissionsAndroid, Platform, View, Text, Pressable, ScrollView, Switch } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { changePreference, loadPreferences, optionalInApp } from "@/features/notifications/service";

const labels = new Map([
  ["PAYMENT", "Pembayaran"], ["CONSULTATION", "Konsultasi"], ["CHAT", "Pesan"],
  ["ASSESSMENT", "Asesmen"], ["FINANCIAL", "Keuangan"], ["SYSTEM", "Akun dan layanan"],
  ["PROMOTION", "Promosi"], ["COMMUNITY", "Komunitas"],
]);

function DevicePermission() {
  const [allowed, setAllowed] = React.useState<boolean>();
  React.useEffect(() => {
    if (Platform.OS !== "android" || Platform.Version < 33) return;
    let active = true;
    const check = () => {
      void PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)
        .then(value => { if (active) setAllowed(value); })
        .catch(() => { if (active) setAllowed(undefined); });
    };
    check();
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") check();
    });
    return () => { active = false; listener.remove(); };
  }, []);

  return (
    <View>
      <Text className="text-justify">Pilihan di bawah berlaku untuk akun Anda. Notifikasi di perangkat juga memerlukan izin sistem.</Text>
      <Text accessibilityLiveRegion="polite">
        {allowed == null ? "Periksa izin di pengaturan perangkat."
          : allowed ? "Izin notifikasi aktif." : "Izin notifikasi belum aktif."}
      </Text>
      {(Platform.OS === "ios" || Platform.OS === "android") && (
        <Pressable accessibilityRole="button" className="min-h-[48px] justify-center"
          onPress={() => Linking.openSettings().catch(() => Alert.alert("Buka pengaturan perangkat dan pilih SeraPhany."))}>
          <Text className="font-bold underline">Buka pengaturan aplikasi</Text>
        </Pressable>
      )}
    </View>
  );
}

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
      <DevicePermission />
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
                  <Text className="flex-1">{label}{locked ? " (wajib)" : ""}</Text>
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
