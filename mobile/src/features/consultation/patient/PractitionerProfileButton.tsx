import React, { useState } from "react";
import { Keyboard, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PractitionerResponseDto } from "@/types/practitioners";

type Props = {
  practitionerId: string;
  name: string;
  title?: string;
  rating?: number;
  compact?: boolean;
  query: {
    data?: PractitionerResponseDto | null;
    isError: boolean;
    isFetching: boolean;
    refetch: () => unknown;
  };
};

// This uses the same patient directory lookup as the session. Only public profile fields
// are presented. No provider selection or navigation away from the current chat.
export function PractitionerProfileButton({ practitionerId, name, title, rating, query, compact }: Props) {
  const [openedId, setOpenedId] = useState<string>();
  const close = () => setOpenedId(undefined);
  const profile = query.data?.id === practitionerId ? query.data : undefined;
  const fullName = profile?.fullName?.trim() || name;
  const role = profile?.type === "PSYCHOLOGIST" ? "Psikolog"
    : profile?.type === "PSYCHIATRIST" ? "Psikiater" : undefined;
  const specialty = profile?.specialization?.trim() || title?.trim();
  const description = [role, specialty]
    .filter((part, i, all) => part && part !== fullName && all.indexOf(part) === i)
    .join(" · ");
  const score = profile?.rating ?? rating;
  const opened = openedId === practitionerId;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lihat profil ${fullName}`}
        accessibilityState={{ expanded: opened }}
        onPress={() => { Keyboard.dismiss(); setOpenedId(practitionerId); }}
        className="min-h-[48px] justify-center active:opacity-60"
      >
        {compact && (
          <Text className="font-bold text-base text-foreground" numberOfLines={1}>{fullName}</Text>
        )}
        <Text className="text-sm text-primary font-semibold">{compact ? "Lihat profil" : "Lihat profil praktisi"} ›</Text>
      </Pressable>
      {opened && (
        <Modal transparent animationType="slide" onRequestClose={close}>
          <View className="flex-1 justify-end bg-black/40">
            <Pressable className="flex-1" accessible={false} onPress={close} />
            <SafeAreaView
              edges={["bottom", "left", "right"]}
              className="w-full max-w-[640px] self-center rounded-t-3xl bg-card"
              style={{ maxHeight: "88%" }}
              accessibilityViewIsModal
            >
              <Text accessibilityRole="header" className="text-xl font-bold text-foreground p-5">
                Profil praktisi
              </Text>
              <ScrollView className="shrink px-5" contentContainerStyle={{ gap: 14, paddingBottom: 16 }}>
                <View className="rounded-2xl bg-muted p-4 flex-row items-center gap-3">
                  <View accessible={false} className="w-12 h-12 rounded-full items-center justify-center bg-card">
                    <Text className="font-bold text-primary text-lg">{fullName.trim().charAt(0).toUpperCase()}</Text>
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="text-lg font-bold text-foreground">{fullName}</Text>
                    {!!description && <Text className="text-base text-foreground">{description}</Text>}
                  </View>
                </View>
                {query.isFetching && !profile ? (
                  <Text accessibilityLiveRegion="polite">Memuat profil…</Text>
                ) : (!profile || query.isError) && (
                  <View>
                    <Text accessibilityLiveRegion="polite" className="text-foreground">
                      {profile ? "Profil belum bisa diperbarui. Anda melihat data terakhir."
                        : query.isError ? "Profil belum bisa dimuat." : "Rincian profil belum tersedia."}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      disabled={query.isFetching}
                      accessibilityState={{ disabled: query.isFetching }}
                      className="min-h-[48px] justify-center"
                      onPress={() => void query.refetch()}
                    >
                      <Text className="font-semibold text-primary">{query.isFetching ? "Memperbarui…" : "Coba lagi"}</Text>
                    </Pressable>
                  </View>
                )}
                {profile && (
                  <>
                    {score != null && score > 0 && score <= 5 && (
                      <Text className="text-foreground">Penilaian pasien · {score.toFixed(1).replace(".", ",")} dari 5</Text>
                    )}
                    {!!profile.experienceYears && profile.experienceYears > 0 && (
                      <Text className="text-foreground">Pengalaman praktik · {profile.experienceYears} tahun</Text>
                    )}
                    {profile.totalSessions != null && profile.totalSessions > 0 && (
                      <Text className="text-foreground">Jumlah sesi · {profile.totalSessions.toLocaleString("id-ID")}</Text>
                    )}
                    {!!profile.educations?.length && (
                      <View className="gap-2">
                        <Text className="text-base font-bold text-foreground">Pendidikan</Text>
                        {profile.educations.map(item => (
                          <Text key={item.id} className="text-foreground">
                            {[item.degree, item.major, item.institution, item.graduationYear].filter(Boolean).join(" · ")}
                          </Text>
                        ))}
                      </View>
                    )}
                    {!!profile.experiences?.length && (
                      <View className="gap-2">
                        <Text className="text-base font-bold text-foreground">Riwayat praktik</Text>
                        {profile.experiences.map(item => (
                          <Text key={item.id} className="text-foreground">
                            {[item.position, item.facilityName].filter(Boolean).join(" · ")}
                          </Text>
                        ))}
                      </View>
                    )}
                  </>
                )}
              </ScrollView>
              <Pressable
                accessibilityRole="button" onPress={close}
                className="min-h-[48px] m-4 bg-primary rounded-xl items-center justify-center active:opacity-80"
              >
                <Text className="text-base text-primary-foreground font-semibold">
                  {compact ? "Kembali ke percakapan" : "Kembali ke konsultasi"}
                </Text>
              </Pressable>
            </SafeAreaView>
          </View>
        </Modal>
      )}
    </>
  );
}
