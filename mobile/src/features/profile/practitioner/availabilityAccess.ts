import type { PractitionerResponseDto } from "@/types/api";

export function canManageAvailability(profile?: Pick<PractitionerResponseDto, "id" | "verificationStatus" | "availabilityStatus"> | null) {
  return Boolean(profile?.id && profile.verificationStatus === "VERIFIED" &&
    ["AVAILABLE", "INACTIVE", "ON_LEAVE"].includes(profile.availabilityStatus));
}
