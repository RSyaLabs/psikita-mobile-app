import { availableSlotTimes, timezoneLabel } from "./availableSlotTimes";
import React, { useState, useMemo } from "react";
import { ArrowLeft } from "lucide-react-native";
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  Pressable,
  Button,
  ButtonText,
  ScrollView,
} from "@/components/ui";
import { haptics } from "@/utils/haptics";
import type { FollowUpSlotDto } from "@/api/followup.service";

interface DateOption {
  id: string;
  dayName: string;
  dayNumber: string;
  fullDate: string;
  isoDate: string;
}

interface FollowUpSchedulePickerViewProps {
  dates: string[];
  selectedDate: string;
  rescheduling: boolean;
  onRetrySlots?: () => void;
  practitionerName?: string;
  sessionDuration?: string;
  isBooking?: boolean;
  availableSlots?: FollowUpSlotDto[];
  isLoadingSlots?: boolean;
  onDateChange?: (isoDate: string) => void;
  onProceedToCheckout: (selectedDate: string, selectedTime: string, isoDate?: string) => void;
  onDismiss: () => void;
}

export function FollowUpSchedulePickerView({
  dates, selectedDate, rescheduling, onRetrySlots,
  practitionerName = "Praktisi",
  sessionDuration = "—",
  isBooking,
  availableSlots = [],
  isLoadingSlots = false,
  onDateChange,
  onProceedToCheckout,
  onDismiss,
}: FollowUpSchedulePickerViewProps) {
  const dateOptions: DateOption[] = useMemo(() => dates.map(isoDate => {
    const date = new Date(isoDate);
    return {
      id: isoDate, isoDate,
      dayName: date.toLocaleDateString("id-ID", { weekday: "short", timeZone: "UTC" }),
      dayNumber: date.toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }),
      fullDate: date.toLocaleDateString("id-ID", {
        day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
      }),
    };
  }), [dates]);

  const zone = timezoneLabel(availableSlots[0]?.timezone);
  const slotEntries = availableSlotTimes(availableSlots);
  const timeSlots = slotEntries.map(entry => entry.label);
  const [choice, setChoice] = useState("");
  const selectedTime = timeSlots.includes(choice) ? choice : "";
  const selectedDateObj = dateOptions.find(date => date.id === selectedDate);
  const handleSelectDate = (date: string) => {
    haptics.selection();
    setChoice("");
    onDateChange?.(date);
  };

  const handleSelectTime = (time: string) => {
    haptics.selection();
    setChoice(time);
  };

  return (
    <Box className="flex-1 bg-background">
      {/* Screen 49 Header: Back to Results & Title */}
      <Box className="bg-card px-4 py-3 border-b border-border">
        <HStack space="sm" className="items-center">
          <Pressable
            onPress={() => {
              haptics.light();
              onDismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel="Kembali ke hasil"
            className="w-11 h-11 items-center justify-center -ml-2 rounded-xl active:bg-muted"
          >
            <ArrowLeft size={24} color="#262130" />
          </Pressable>
          <Heading size="sm" bold className="text-foreground text-lg">
            Pilih jadwal lanjutan
          </Heading>
        </HStack>
      </Box>

      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ paddingVertical: 18, gap: 18 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Practitioner Summary Card */}
        <Box className="border border-border bg-card rounded-2xl p-4 shadow-xs">
          <HStack space="sm" className="items-center">
            <Box className="w-11 h-11 rounded-full border-[1.5px] border-dashed border-[#75618E] bg-muted items-center justify-center flex-shrink-0">
              <Text className="text-sm font-bold text-primary">
                {practitionerName.charAt(0)}
              </Text>
            </Box>
            <VStack className="flex-1">
              <Text className="text-base font-bold text-foreground">
                {practitionerName}
              </Text>
              <Text className="text-sm text-muted-foreground mt-0.5">
                Sesi lanjutan · {sessionDuration}
              </Text>
            </VStack>
          </HStack>
        </Box>

        {/* Section 1: PILIH TANGGAL */}
        <VStack space="xs">
          <Heading
            size="sm"
            bold
            className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-1"
          >
            PILIH TANGGAL
          </Heading>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {dateOptions.map((date) => {
              const isSelected = date.id === selectedDate;
              return (
                <Pressable
                  key={date.id}
                  onPress={() => handleSelectDate(date.id)}
                  accessibilityRole="button"
                  accessibilityLabel={date.fullDate}
                  accessibilityState={{ selected: isSelected }}
                  className={`min-w-[72px] px-2 min-h-[64px] rounded-2xl items-center justify-center border ${
                    isSelected
                      ? "bg-muted border-[2.5px] border-primary"
                      : "bg-card border-border active:bg-muted"
                  }`}
                >
                  <Text
                    className={`text-sm ${
                      isSelected
                        ? "font-bold text-primary"
                        : "font-medium text-foreground"
                    }`}
                  >
                    {date.dayName}
                  </Text>
                  <Text
                    className={`text-base ${
                      isSelected
                        ? "font-bold text-primary"
                        : "font-semibold text-foreground"
                    }`}
                  >
                    {date.dayNumber}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </VStack>

        {/* Section 2: PILIH JAM */}
        <VStack space="xs">
          <Heading
            size="sm"
            bold
            className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-1"
          >
            PILIH JAM{zone ? ` (${zone})` : ""}
          </Heading>
          {isLoadingSlots ? (
            <Box className="border border-border bg-card rounded-2xl p-4">
              <Text className="text-sm text-muted-foreground">
                Memuat slot jadwal praktisi...
              </Text>
            </Box>
          ) : onRetrySlots ? (
            <Button variant="outline" onPress={onRetrySlots}><ButtonText>Muat ulang jadwal</ButtonText></Button>
          ) : timeSlots.length === 0 ? (
            <Box className="border border-dashed border-border bg-card rounded-2xl p-4">
              <Text className="text-justify text-sm text-muted-foreground">
                Belum ada slot jadwal tersedia pada tanggal ini. Pilih tanggal lain atau hubungi admin.
              </Text>
            </Box>
          ) : (
            <Box className="flex-row flex-wrap gap-2.5">
              {timeSlots.map((time) => {
                const isSelected = time === selectedTime;
                return (
                  <Pressable
                    key={time}
                    onPress={() => handleSelectTime(time)}
                    accessibilityRole="button"
                    accessibilityLabel={`Jam ${time} ${zone}`}
                    accessibilityState={{ selected: isSelected }}
                    className={`w-[31%] min-h-[52px] rounded-2xl items-center justify-center border ${
                      isSelected
                        ? "bg-muted border-[2.5px] border-primary"
                        : "bg-card border-border active:bg-muted"
                    }`}
                  >
                    <Text
                      className={`text-base ${
                        isSelected
                          ? "font-bold text-primary"
                          : "font-semibold text-foreground"
                      }`}
                    >
                      {time}
                    </Text>
                  </Pressable>
                );
              })}
            </Box>
          )}
        </VStack>

        {/* Info Callout */}
        <Box className="border border-dashed border-[#75618E] bg-[#FAF8F5] rounded-2xl p-4">
          <Text className="text-sm text-foreground leading-relaxed">
            {rescheduling ? "Periksa waktu baru sebelum mengubah jadwal." : "Selesaikan pembayaran sebelum batas waktu yang tertera pada tagihan."}
          </Text>
        </Box>

        {/* Bottom Actions */}
        <VStack space="xs" className="mt-auto pb-6">
          <Button
            isDisabled={isBooking || !selectedTime || !!onRetrySlots}
            onPress={() => {
              if (isBooking || !selectedTime || !selectedDateObj || onRetrySlots) return;
              haptics.selection();
              const matchedSlot = slotEntries.find((e) => e.label === selectedTime);
              if (!matchedSlot?.rawStartTime) return;
              onProceedToCheckout(
                selectedDateObj.fullDate,
                selectedTime,
                matchedSlot.rawStartTime,
              );
            }}
            accessibilityRole="button"
            accessibilityLabel={rescheduling ? "Ubah jadwal" : "Pesan dan Lanjut Bayar"}
            className="h-12 rounded-xl bg-primary active:opacity-90"
          >
            <ButtonText className="text-base font-bold text-primary-foreground">
              {isBooking ? "Memproses..." : rescheduling ? "Ubah jadwal" : "Pesan & Lanjut Bayar"}
            </ButtonText>
          </Button>

          <Pressable
            onPress={() => {
              haptics.light();
              onDismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel="Nanti saja"
            className="min-h-[44px] items-center justify-center active:opacity-70 mt-1"
          >
            <Text className="text-sm font-semibold text-foreground">
              Nanti saja
            </Text>
          </Pressable>
        </VStack>
      </ScrollView>
    </Box>
  );
}
