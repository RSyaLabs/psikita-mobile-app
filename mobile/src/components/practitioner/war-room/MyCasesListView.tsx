import React, { useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { haptics } from "@/utils/haptics";

export interface MyCaseItem {
  id: string;
  patientName: string;
  complaint: string;
  statusText: string;
  actionText: string;
  actionType: "session" | "view" | "fill" | "follow-up";
  category?: "aktif" | "selesai";
}

interface MyCasesListViewProps {
  cases?: MyCaseItem[];
  onOpenSession?: (id: string) => void;
  onOpenDiagnosis?: (id: string) => void;
  onGoToNewOffers?: () => void;
}

export function MyCasesListView({
  cases = [],
  onOpenSession,
  onOpenDiagnosis,
  onGoToNewOffers,
}: MyCasesListViewProps) {
  const [filter, setFilter] = useState<"aktif" | "selesai">("aktif");
  const visibleCases = cases.filter((item) =>
    item.category ? item.category === filter : filter === "aktif",
  );

  return (
    <ScrollView
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, paddingBottom: 132, gap: 18 }}
      showsVerticalScrollIndicator={false}
      testID="my-cases-list-scroll"
    >
      {/* Header */}
      <View className="pt-2 gap-0.5">
        <Text className="text-[26px] font-bold text-[#222222]">Kasus Saya</Text>
        <Text className="text-[15px] text-[#555555]">Kasus yang Anda tangani.</Text>
      </View>

      {/* Filter Tabs */}
      <View className="flex-row gap-2">
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Kasus Aktif"
          accessibilityState={{ selected: filter === "aktif" }}
          testID="tab-cases-active"
          onPress={() => { haptics.selection(); setFilter("aktif"); }}
          className={`flex-1 min-h-[48px] rounded-full items-center justify-center ${
            filter === "aktif"
              ? "bg-muted"
              : "border border-border bg-white"
          }`}
        >
          <Text
            className={`text-sm ${
              filter === "aktif" ? "font-bold text-[#222222]" : "text-[#555555]"
            }`}
          >
            Aktif
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel="Kasus Selesai"
          accessibilityState={{ selected: filter === "selesai" }}
          testID="tab-cases-completed"
          onPress={() => { haptics.selection(); setFilter("selesai"); }}
          className={`flex-1 min-h-[48px] rounded-full items-center justify-center ${
            filter === "selesai"
              ? "bg-muted"
              : "border border-border bg-white"
          }`}
        >
          <Text
            className={`text-sm ${
              filter === "selesai" ? "font-bold text-[#222222]" : "text-[#555555]"
            }`}
          >
            Selesai
          </Text>
        </Pressable>
      </View>

      {/* Cases List */}
      <View className="border border-border rounded-xl bg-white overflow-hidden">
        {visibleCases.length === 0 ? (
          <View className="p-5">
            <Text className="text-[15px] font-bold text-[#222222]">
              {filter === "aktif" ? "Belum ada kasus aktif" : "Belum ada kasus selesai"}
            </Text>
            <Text className="text-sm text-[#555555] mt-1">
              {filter === "aktif"
                ? "Kasus yang Anda klaim atau dialokasikan admin akan muncul di sini."
                : "Riwayat sesi yang sudah selesai akan tersimpan di tab ini."}
            </Text>
          </View>
        ) : (
          visibleCases.map((item, idx) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.patientName}, ${item.complaint}, ${item.statusText}, ${item.actionText}`}
              testID={`btn-case-row-${idx}`}
              onPress={() => {
                haptics.selection();
                if (item.actionType === "session" || item.actionType === "view" || item.actionType === "follow-up") {
                  onOpenSession?.(item.id);
                } else if (item.actionType === "fill") {
                  onOpenDiagnosis?.(item.id);
                }
              }}
              className={`items-start gap-1 min-h-[72px] px-4 py-2.5 active:bg-stone-50 ${
                idx > 0 ? "border-t border-border" : ""
              }`}
            >
              <View className="w-full">
                <Text className="text-[15px] font-bold text-[#222222]">{item.patientName}</Text>
                <Text className="text-sm text-[#555555] mt-0.5">
                  {item.complaint} · {item.statusText}
                </Text>
              </View>
              <Text className="text-sm font-semibold text-primary">{item.actionText}</Text>
            </Pressable>
          ))
        )}
      </View>

      <Text className="text-sm leading-relaxed text-muted-foreground">
        Kasus baru ada di daftar penawaran. Kasus lanjutan tidak dicocokkan ulang.
      </Text>
      {onGoToNewOffers && (
        <Pressable accessibilityRole="button"
          onPress={() => { haptics.selection(); onGoToNewOffers(); }}
          className="min-h-[48px] items-center justify-center rounded-xl bg-primary px-4 py-3">
          <Text className="text-base font-semibold text-primary-foreground">Lihat kasus baru</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
