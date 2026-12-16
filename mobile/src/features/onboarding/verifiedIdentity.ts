import type { IdentityVerificationStatusDto } from "@/api/identity-verification.service";
import { isKycVerifiedStatus } from "@/utils/profile-name";
import { z } from "zod";

const identity = z.object({
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  fullName: z.string().nullish(),
  birthDate: z.string().transform(value => value.split("T")[0]).pipe(z.string().date()),
  nik: z.string().trim().regex(/^\d{16}$/),
});

export function registrationIdentity(status?: IdentityVerificationStatusDto) {
  if (!isKycVerifiedStatus(status?.status)) return;
  const parsed = identity.safeParse(status?.identity);
  if (!parsed.success) return;
  return {
    ...parsed.data,
    fullName: parsed.data.fullName?.trim() || [parsed.data.firstName, parsed.data.lastName].join(" "),
  };
}
