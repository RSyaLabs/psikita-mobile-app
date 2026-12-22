import { AccountHeader } from "@/components/common/AccountHeader";
import type { usePatientAccount } from "./usePatientAccount";

export function ProfileHeader({
  avatarData,
  patientName,
}: Pick<ReturnType<typeof usePatientAccount>, "avatarData" | "patientName">) {
  return (
    <AccountHeader
      name={patientName}
      subtitle={patientName.trim().toLowerCase() === "pasien" ? undefined : "Pasien"}
      avatarUrl={avatarData?.avatarUrl}
    />
  );
}
