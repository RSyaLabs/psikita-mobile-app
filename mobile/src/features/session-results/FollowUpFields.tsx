import React from "react";
import { TextInput } from "react-native";
import { Heading, HStack, Pressable, Text, VStack } from "@/components/ui";
import { MAX_FOLLOW_UP_REASON_LENGTH, type FollowUpDraft } from "./followUpDecision";

interface Props {
  value: FollowUpDraft;
  onChange: (value: FollowUpDraft) => void;
  busy: boolean;
  reasonRequired: boolean;
}

export function FollowUpFields({ value, onChange, busy, reasonRequired }: Props) {
  const choice = (label: string, selected: boolean, change: Partial<FollowUpDraft>) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: busy }}
      disabled={busy}
      onPress={() => onChange({ ...value, ...change })}
      className={`flex-1 min-h-[48px] justify-center items-center rounded-xl border ${
        selected ? "border-primary bg-primary" : "border-border bg-card"
      }`}
    >
      <Text bold={selected} className={selected ? "text-primary-foreground" : "text-foreground"}>{label}</Text>
    </Pressable>
  );
  const shortReason = value.reason.trim().length < 10;
  return (
    <VStack space="sm">
      <Heading size="sm">Perlu sesi lanjutan?</Heading>
      <HStack space="sm">
        {choice("Ya", value.required === true, { required: true })}
        {choice("Tidak perlu", value.required === false, { required: false })}
      </HStack>
      {value.required === true && (
        <>
          <Text>Durasi sesi lanjutan</Text>
          <HStack space="sm">
            {choice("30 menit", value.durationMinutes === 30, { durationMinutes: 30 })}
            {choice("60 menit", value.durationMinutes === 60, { durationMinutes: 60 })}
          </HStack>
          <Text>Masa berlaku rekomendasi (1–60 hari)</Text>
          <TextInput
            accessibilityLabel="Masa berlaku dalam hari"
            editable={!busy}
            keyboardType="number-pad"
            maxLength={2}
            value={value.days}
            placeholder="Jumlah hari"
            className="min-h-[48px] rounded-xl border border-border bg-card px-3 text-foreground"
            onChangeText={days => onChange({ ...value, days: days.replace(/\D/g, "") })}
          />
          {value.days !== "" && (Number(value.days) < 1 || Number(value.days) > 60) &&
            <Text className="text-destructive">Masukkan 1 sampai 60 hari.</Text>}
        </>
      )}
      {value.required === false && (
        <>
          <Text>Alasan tanpa sesi lanjutan{reasonRequired ? " (wajib)" : " (opsional)"}</Text>
          <TextInput
            accessibilityLabel="Alasan tanpa sesi lanjutan"
            editable={!busy}
            multiline
            value={value.reason}
            maxLength={MAX_FOLLOW_UP_REASON_LENGTH}
            textAlignVertical="top"
            className="min-h-[96px] rounded-xl border border-border bg-card p-3 text-foreground"
            onChangeText={reason => onChange({ ...value, reason })}
          />
          {value.reason.trim().length > MAX_FOLLOW_UP_REASON_LENGTH &&
            <Text className="text-destructive">Ringkas alasan menjadi maksimal 500 karakter.</Text>}
          {shortReason && (reasonRequired || Boolean(value.reason.trim())) &&
            <Text className="text-destructive">Jelaskan alasan dalam minimal 10 karakter.</Text>}
        </>
      )}
    </VStack>
  );
}
