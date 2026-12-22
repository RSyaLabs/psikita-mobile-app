import React, { useState } from "react";
import { Image, View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { AppIcon } from "@/components/common/AppIcon";

interface PersonalDataViewProps {
  initialData?: { fullName?: string; email?: string; phone?: string; birthDate?: string };
  avatarUrl?: string;
  isSaving?: boolean;
  onBack?: () => void;
  onSave?: (data: { phone: string }) => void;
  onCancel?: () => void;
}

export function PersonalDataView({
  initialData,
  avatarUrl,
  isSaving = false,
  onBack,
  onSave,
  onCancel,
}: PersonalDataViewProps) {
  const { fullName = "", email = "", birthDate = "" } = initialData ?? {};
  const [editedPhone, setPhone] = useState<string>();
  const phone = editedPhone ?? initialData?.phone ?? "";
  const avatarInitial = fullName.trim().slice(0, 1).toUpperCase();

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      className="flex-1 bg-[#FAF8F5]"
      contentContainerStyle={{ padding: 24, gap: 18 }}
      showsVerticalScrollIndicator={false}
      testID="personal-data-scroll"
    >
      <View className="flex-row items-center gap-1 -ml-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          disabled={isSaving}
          accessibilityState={{ disabled: isSaving }}
          testID="btn-personal-data-back"
          onPress={() => { haptics.light(); onBack?.(); }}
          className="w-12 h-12 items-center justify-center rounded-full active:bg-stone-200/50"
        >
          <AppIcon icon={ChevronLeft} size={24} tone="foreground" />
        </Pressable>
        <Text className="text-[17px] font-bold text-[#222222]">Data diri</Text>
      </View>

      <View className="flex-row items-center gap-3.5">
        <View
          aria-hidden={true}
          className="w-16 h-16 border-[1.5px] border-[#333333] rounded-full items-center justify-center bg-white"
        >
          {avatarUrl ? <Image source={{ uri: avatarUrl }} style={{ width: 60, height: 60, borderRadius: 30 }} />
            : <Text className="text-[28px] font-bold text-[#222222]">{avatarInitial}</Text>}
        </View>
      </View>

      <View className="gap-1.5">
        <Text className="text-[15px] font-semibold text-[#222222]">Nama lengkap</Text>
        <TextInput
          placeholderTextColor="#777777"
          value={fullName}
          editable={false}
          testID="input-fullname"
          accessibilityLabel="Nama lengkap"
          className="h-[52px] border-[1.5px] border-[#333333] rounded-[10px] px-4 text-[16px] text-[#222222] bg-white"
        />
        <Text className="text-sm text-[#555555]">Terkunci setelah verifikasi identitas.</Text>
      </View>

      <View className="gap-1.5">
        <Text className="text-[15px] font-semibold text-[#222222]">Email</Text>
        <TextInput
          placeholderTextColor="#777777"
          value={email}
          editable={false}
          testID="input-email"
          accessibilityLabel="Email"
          className="h-[52px] border-[1.5px] border-[#333333] rounded-[10px] px-4 text-[16px] text-[#222222] bg-stone-100"
        />
      </View>

      <View className="gap-1.5">
        <Text className="text-[15px] font-semibold text-[#222222]">Nomor telepon</Text>
        <TextInput
          keyboardType="phone-pad"
          placeholder="+62 812-3456-7890"
          placeholderTextColor="#777777"
          value={phone}
          editable={!isSaving}
          onChangeText={setPhone}
          testID="input-phone"
          accessibilityLabel="Nomor telepon"
          className="h-[52px] border-[1.5px] border-[#333333] rounded-[10px] px-4 text-[16px] text-[#222222] bg-white"
        />
      </View>

      <View className="gap-1.5">
        <Text className="text-[15px] font-semibold text-[#222222]">Tanggal lahir</Text>
        <TextInput
          placeholderTextColor="#777777"
          value={birthDate}
          editable={false}
          testID="input-birthdate"
          accessibilityLabel="Tanggal lahir"
          className="h-[52px] border-[1.5px] border-[#333333] rounded-[10px] px-4 text-[16px] text-[#222222] bg-white"
        />
      </View>

      <View className="border-[1.5px] border-dashed border-[#777777] rounded-xl p-3.5 bg-stone-50/60">
        <Text className="text-sm leading-relaxed text-[#555555]">
          Perubahan nama dan tanggal lahir memerlukan verifikasi identitas ulang.
        </Text>
      </View>

      <View className="mt-4 gap-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Simpan"
          testID="btn-personal-data-save"
          disabled={isSaving}
          onPress={() => { haptics.medium(); onSave?.({ phone }); }}
          className={`h-[52px] border-[1.5px] border-[#222222] rounded-[10px] items-center justify-center active:opacity-90 ${
            isSaving ? "bg-[#555555] opacity-70" : "bg-[#222222]"
          }`}
        >
          <Text className="text-[16px] font-semibold text-white">
            {isSaving ? "Menyimpan..." : "Simpan"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Batal"
          disabled={isSaving}
          accessibilityState={{ disabled: isSaving }}
          testID="btn-personal-data-cancel"
          onPress={() => { haptics.light(); onCancel ? onCancel() : onBack?.(); }}
          className="min-h-[44px] items-center justify-center active:opacity-70"
        >
          <Text className="text-[15px] font-semibold text-[#222222]">Batal</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
