import React, { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView } from "react-native";
import { ChevronLeft, Check } from "lucide-react-native";
import { haptics } from "@/utils/haptics";
import { AppIcon } from "@/components/common/AppIcon";

interface DeleteAccountViewProps {
  onBack?: () => void;
  onConfirmDelete?: () => void;
  onCancel?: () => void;
  isLoading?: boolean;
}

export function DeleteAccountView({
  onBack,
  onConfirmDelete,
  onCancel,
  isLoading = false,
}: DeleteAccountViewProps) {
  const [confirmation, setConfirmation] = useState("");
  const [isAgreed, setIsAgreed] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDelete = () => {
    if (isLoading) return;
    if (confirmation.trim().toUpperCase() !== "HAPUS") {
      haptics.error();
      setErrorMsg("Ketik HAPUS untuk mengonfirmasi permintaan.");
      return;
    }
    if (!isAgreed) {
      haptics.error();
      setErrorMsg("Centang persetujuan sebelum menghapus akun.");
      return;
    }
    setErrorMsg(null);
    haptics.medium();
    onConfirmDelete?.();
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: 24, gap: 18 }}
      showsVerticalScrollIndicator={false}
      testID="delete-account-scroll"
    >
      <View className="flex-row items-center gap-1 -ml-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          disabled={isLoading}
          testID="btn-delete-account-back"
          onPress={() => { haptics.light(); onBack?.(); }}
          className="w-12 h-12 items-center justify-center rounded-full active:bg-stone-200/50"
        >
          <AppIcon icon={ChevronLeft} size={24} tone="foreground" />
        </Pressable>
        <Text className="text-[17px] font-bold text-[#222222]">Hapus akun</Text>
      </View>

      <View className="border border-border rounded-[14px] p-4 gap-2 bg-card">
        <Text className="text-[22px] font-bold text-[#222222]">Ajukan penghapusan akun?</Text>
        <Text className="text-justify text-[15px] leading-relaxed text-[#333333]">
          Penghapusan akun dijadwalkan setelah permintaan diterima. Tindakan ini berbeda dari keluar akun.
        </Text>
      </View>

      <View className="gap-2 px-1">
        {["Anda akan keluar dari akun ini setelah permintaan diterima.", "Setelah akun dihapus, Anda tidak dapat lagi menggunakannya untuk masuk.", "Riwayat transaksi dan rekam medis klinis disimpan sesuai kewajiban hukum layanan kesehatan."].map((item, idx) => (
          <View key={idx} className="flex-row items-start gap-2">
            <Text className="text-[15px] text-[#333333]">•</Text>
            <Text className="flex-1 text-[15px] leading-relaxed text-[#333333]">{item}</Text>
          </View>
        ))}
      </View>

      <View className="border border-border rounded-xl p-3 bg-card">
        <Text className="text-justify text-sm leading-relaxed text-[#333333]">
          Selesaikan konsultasi dan pembayaran yang masih berjalan sebelum mengajukan penghapusan.
        </Text>
      </View>

      <View className="gap-1.5">
        <Text className="text-[15px] font-semibold text-[#222222]">Ketik HAPUS untuk mengonfirmasi</Text>
        <TextInput
          placeholder="HAPUS"
          placeholderTextColor="#777777"
          autoCorrect={false}
          autoCapitalize="characters"
          editable={!isLoading}
          value={confirmation}
          onChangeText={(val) => { setConfirmation(val); setErrorMsg(null); }}
          testID="input-delete-confirm"
          accessibilityLabel="Ketik HAPUS untuk mengonfirmasi"
          className="h-[52px] border border-border rounded-[10px] px-4 text-[16px] text-[#222222] bg-card"
        />
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isAgreed }}
        accessibilityLabel="Saya mengerti dan ingin menghapus akun"
        disabled={isLoading}
          testID="checkbox-delete-confirm"
        onPress={() => { haptics.selection(); setIsAgreed(!isAgreed); setErrorMsg(null); }}
        className="flex-row items-center gap-3 min-h-[56px] border border-border rounded-xl px-4 bg-card active:bg-stone-50"
      >
        <View
          className={`w-6 h-6 border border-border rounded items-center justify-center ${
            isAgreed ? "bg-primary" : "bg-card"
          }`}
        >
          {isAgreed && <AppIcon icon={Check} size={16} tone="white" />}
        </View>
        <Text className="flex-1 text-[15px] text-[#222222]">Saya mengerti dan ingin menghapus akun</Text>
      </Pressable>

      {errorMsg && (
        <Text accessibilityRole="alert" testID="txt-delete-error" className="text-sm font-semibold text-red-600 -mt-2">
          {errorMsg}
        </Text>
      )}

      <View className="mt-4 gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hapus Akun Saya"
          testID="btn-confirm-delete-account"
          disabled={isLoading}
          onPress={handleDelete}
          className={`h-[52px] border border-destructive rounded-[10px] items-center justify-center bg-card active:bg-red-50 ${
            isLoading ? "opacity-60" : ""
          }`}
        >
          <Text className="text-[16px] font-semibold text-[#222222]">
            {isLoading ? "Memproses..." : "Hapus Akun Saya"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Batal dan kembali"
          disabled={isLoading}
          testID="btn-cancel-delete-account"
          onPress={() => { haptics.light(); onCancel ? onCancel() : onBack?.(); }}
          className="h-[52px] border-[1.5px] border-[#222222] rounded-[10px] bg-primary items-center justify-center active:opacity-90"
        >
          <Text className="text-[16px] font-semibold text-white">Batal dan kembali</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
