import React from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { Check } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { AppIcon } from "@/components/common/AppIcon";

interface CaseAcceptedViewProps {
  patientName?: string;
  readyToJoin?: boolean;
  canCheckAccess?: boolean;
  onViewPatientContext?: () => void;
  onEnterSession?: () => void;
  onBackToCases?: () => void;
}

export function CaseAcceptedView({
  patientName = "Pasien",
  readyToJoin = false,
  canCheckAccess = false,
  onViewPatientContext,
  onEnterSession,
  onBackToCases,
}: CaseAcceptedViewProps) {
  const action = readyToJoin ? "Masuk Sesi" : canCheckAccess ? "Periksa akses sesi" : "Menunggu akses sesi";
  const enabled = Boolean(onEnterSession && (readyToJoin || canCheckAccess));
  return (
    <ScrollView
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, gap: 18 }}
      showsVerticalScrollIndicator={false}
      testID="case-accepted-scroll"
    >
      {/* Hero Success Badge */}
      <View className="items-center gap-2.5 mt-2 text-center">
        <View
          aria-hidden={true}
          className="w-[72px] h-[72px] border border-border rounded-full items-center justify-center bg-white"
        >
          <AppIcon icon={Check} size={32} tone="foreground" />
        </View>
        <Text className="text-[26px] font-bold text-[#222222] mt-1.5">Kasus diterima</Text>
        <Text className="text-[15px] leading-relaxed text-[#555555]">
          {readyToJoin ? "Anda dapat membuka ruang konsultasi." : canCheckAccess
            ? "Periksa apakah Anda sudah bisa masuk ke ruang konsultasi."
            : "Akses ke ruang konsultasi belum tersedia."}
        </Text>
      </View>

      {/* Patient Section */}
      <View className="border border-border rounded-[14px] p-4 gap-1.5 bg-white">
        <Text className="text-sm font-bold tracking-wider text-[#555555]">PASIEN</Text>
        <Text className="text-[17px] font-bold text-[#222222]">{patientName}</Text>
        {readyToJoin && onViewPatientContext && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat konteks klinis lengkap"
            testID="btn-view-patient-context"
            onPress={() => { haptics.selection(); onViewPatientContext(); }}
            className="min-h-[48px] justify-center active:opacity-70"
          >
            <Text className="text-[15px] font-semibold text-[#222222]">Lihat konteks klinis lengkap ›</Text>
          </Pressable>
        )}
      </View>

      <View className="gap-3 mt-auto">
        <Text accessibilityLiveRegion="polite" className="text-base font-bold text-center text-foreground">
          {readyToJoin ? "Akses sesi tersedia" : canCheckAccess ? "Akses belum diperiksa" : "Menunggu konfirmasi sesi"}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          accessibilityState={{ disabled: !enabled }}
          testID="btn-enter-session"
          disabled={!enabled}
          onPress={() => {
            if (!enabled) return;
            haptics.selection();
            onEnterSession?.();
          }}
          className={`min-h-[52px] rounded-xl items-center justify-center px-3 py-2 ${
            enabled ? "bg-primary active:opacity-90" : "bg-muted border border-border"
          }`}
        >
          <Text className={`text-base font-semibold ${enabled ? "text-primary-foreground" : "text-muted-foreground"}`}>
            {action}
          </Text>
        </Pressable>
        {!readyToJoin && (
          <Text className="text-sm text-center text-muted-foreground">
            {canCheckAccess
              ? "Jika akses tersedia, Anda akan langsung masuk ke ruang konsultasi."
              : "Buka Kasus Saya untuk memeriksa status sesi ini kembali."}
          </Text>
        )}
      </View>

      {/* Back to Cases */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Kembali ke Kasus Saya"
        testID="btn-back-to-cases"
        onPress={() => { haptics.light(); onBackToCases?.(); }}
        className="min-h-[48px] items-center justify-center active:opacity-70 -mt-2"
      >
        <Text className="text-[15px] font-semibold text-[#222222]">Kembali ke Kasus Saya</Text>
      </Pressable>
    </ScrollView>
  );
}
