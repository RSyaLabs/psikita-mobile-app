import { hasActivePrescription } from "./prescription";
import React from "react";
import { Alert, Linking } from "react-native";
import { useRouter } from "expo-router";
import type { PatientConsultationResultDto } from "@/api/patient.service";
import { ROUTES } from "@/constants/routes";
import { Button, ButtonText, Card, Text } from "@/components/ui";

function letterLink(value: unknown) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
}

export function PatientDocuments({ result }: { result: PatientConsultationResultDto }) {
  const router = useRouter();
  const referrals = new Map<string, Record<string, unknown>>();
  for (const item of [result.referral, ...(result.referrals ?? [])]) {
    if (typeof item?.referralId === "string" && item.referralId) referrals.set(item.referralId, item);
  }
  return (
    <>
      {hasActivePrescription(result) && (
        <Button variant="outline" onPress={() => router.push({
          pathname: ROUTES.PATIENT.PRESCRIPTION,
          params: { consultationId: result.consultationId },
        })}><ButtonText>Lihat resep sesi ini</ButtonText></Button>
      )}
      {Array.from(referrals, ([id, entry]) => {
        const url = letterLink(entry.letterUrl);
        if (!["SENT", "ACCEPTED", "COMPLETED"].includes(String(entry.status))) return null;
        return (
          <Card key={id} className="gap-2 p-4">
            <Text bold>Surat rujukan</Text>
            {typeof entry.destinationFacilityName === "string" && <Text>{entry.destinationFacilityName}</Text>}
            {url ? (
              <Button variant="outline" onPress={() => {
                void Linking.openURL(url).catch(() => Alert.alert("Surat belum bisa dibuka", "Coba lagi nanti."));
              }}><ButtonText>Buka surat rujukan</ButtonText></Button>
            ) : (
              <Button variant="outline" onPress={() => router.push({
                pathname: ROUTES.PATIENT.REFERRAL,
                params: { consultationId: result.consultationId, referralId: id },
              })}><ButtonText>Lihat detail rujukan</ButtonText></Button>
            )}
          </Card>
        );
      })}
    </>
  );
}
