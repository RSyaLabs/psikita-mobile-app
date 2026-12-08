import React, { useState, useEffect, useMemo } from "react";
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

export interface FollowUpSchedulePickerViewProps {
  practitionerName?: string;
  sessionDuration?: string;
  availableSlots?: FollowUpSlotDto[];
  isLoadingSlots?: boolean;
  onDateChange?: (isoDate: string) => void;
  onProceedToCheckout: (selectedDate: string, selectedTime: string, isoDate?: string) => void;
  onDismiss: () => void;
}

export function FollowUpSchedulePickerView({
  practitionerName = "Psikolog Pendamping",
  sessionDuration = "50 menit",
  availableSlots,
  isLoadingSlots = false,
  onDateChange,
  onProceedToCheckout,
  onDismiss,
}: FollowUpSchedulePickerViewProps) {
  const dateOptions: DateOption[] = useMemo(
    () =>
      Array.from({ length: 5 }, (_, idx) => {
        const d = new Date();
        d.setDate(d.getDate() + idx + 1);
        const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return {
          id: `d-${idx + 1}`,
          dayName: dayNames[d.getDay()],
          dayNumber: String(d.getDate()),
          fullDate: d.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
          isoDate: `${yyyy}-${mm}-${dd}`,
        };
      }),
    [],
  );

  const slotEntries = useMemo(() => {
    if (availableSlots === undefined) {
      return ["09.00", "10.00", "11.00", "14.00", "15.00", "19.00"].map((label) => ({
        label,
        rawStartTime: undefined as string | undefined,
      }));
    }
    return availableSlots
      .filter((s) => s.isAvailable !== false)
      .map((s) => {
        if (s.startTime.includes("T")) {
          const parsed = new Date(s.startTime);
          if (!Number.isNaN(parsed.getTime())) {
            const formatted = parsed
              .toLocaleTimeString("id-ID", {
                timeZone: "Asia/Jakarta",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })
              .replace(":", ".");
            return { label: formatted, rawStartTime: s.startTime };
          }
          return { label: s.startTime.slice(11, 16).replace(":", "."), rawStartTime: s.startTime };
        }
        return { label: s.startTime.slice(0, 5).replace(":", "."), rawStartTime: undefined };
      });
  }, [availableSlots]);
  const timeSlots = useMemo(() => slotEntries.map((e) => e.label), [slotEntries]);

  const [selectedDateId, setSelectedDateId] = useState<string>("d-1");
  const [selectedTime, setSelectedTime] = useState<string>(timeSlots[0] || "");

  useEffect(() => {
    if (timeSlots.length > 0 && !timeSlots.includes(selectedTime)) {
      setSelectedTime(timeSlots[0]);
    } else if (timeSlots.length === 0) {
      setSelectedTime("");
    }
  }, [timeSlots, selectedTime]);

  const selectedDateObj =
    dateOptions.find((d) => d.id === selectedDateId) || dateOptions[0];

  const handleSelectDate = (id: string) => {
    haptics.selection();
    setSelectedDateId(id);
    const picked = dateOptions.find((d) => d.id === id);
    if (picked) {
      onDateChange?.(picked.isoDate);
    }
  };

  const handleSelectTime = (time: string) => {
    haptics.selection();
    setSelectedTime(time);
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
          <HStack space="xs" className="w-full">
            {dateOptions.map((date) => {
              const isSelected = date.id === selectedDateId;
              return (
                <Pressable
                  key={date.id}
                  onPress={() => handleSelectDate(date.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${date.dayName} ${date.dayNumber}`}
                  accessibilityState={{ selected: isSelected }}
                  className={`flex-1 min-h-[64px] rounded-2xl items-center justify-center border ${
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
          </HStack>
        </VStack>

        {/* Section 2: PILIH JAM (WIB) */}
        <VStack space="xs">
          <Heading
            size="sm"
            bold
            className="text-sm uppercase tracking-wider text-muted-foreground font-bold mb-1"
          >
            PILIH JAM (WIB)
          </Heading>
          {isLoadingSlots ? (
            <Box className="border border-border bg-card rounded-2xl p-4">
              <Text className="text-sm text-muted-foreground">
                Memuat slot jadwal praktisi...
              </Text>
            </Box>
          ) : timeSlots.length === 0 ? (
            <Box className="border border-dashed border-border bg-card rounded-2xl p-4">
              <Text className="text-sm text-muted-foreground">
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
                    accessibilityLabel={`Jam ${time} WIB`}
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
            Jadwal ditahan 30 menit setelah kamu memesan. Bayar sebelum waktu habis.
          </Text>
        </Box>

        {/* Bottom Actions */}
        <VStack space="xs" className="mt-auto pb-6">
          <Button
            isDisabled={!selectedTime}
            onPress={() => {
              if (!selectedTime) return;
              haptics.selection();
              const matchedSlot = slotEntries.find((e) => e.label === selectedTime);
              onProceedToCheckout(
                selectedDateObj.fullDate,
                selectedTime,
                matchedSlot?.rawStartTime || selectedDateObj.isoDate,
              );
            }}
            accessibilityRole="button"
            accessibilityLabel="Pesan dan Lanjut Bayar"
            className="h-12 rounded-xl bg-primary active:opacity-90"
          >
            <ButtonText className="text-base font-bold text-primary-foreground">
              Pesan & Lanjut Bayar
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
