import { z } from "zod";
import { PRACTITIONER_TYPES } from "@/constants/enums";

export const PASSWORD_REQUIREMENT_HINT =
  "Minimal 8 karakter dengan huruf besar, huruf kecil, angka, dan simbol (contoh: !@#$).";

export function validateStrongPassword(password: string): string | null {
  if (password.length < 8) {
    return "Kata sandi wajib memiliki minimal 8 karakter.";
  }
  if (password.length > 128) {
    return "Kata sandi maksimal 128 karakter.";
  }

  const missing: string[] = [];
  if (!/[A-Z]/.test(password)) missing.push("huruf besar (A-Z)");
  if (!/[a-z]/.test(password)) missing.push("huruf kecil (a-z)");
  if (!/\d/.test(password)) missing.push("angka (0-9)");
  if (!/[^A-Za-z0-9\s]/.test(password)) missing.push("simbol (!@#$)");

  if (missing.length > 0) {
    return `Kata sandi wajib mengandung ${missing.join(", ")}.`;
  }
  return null;
}

export const practitionerRegisterSchema = z.object({
  fullName: z.string().min(3, "Nama lengkap beserta gelar wajib diisi"),
  strNumber: z.string().min(5, "Nomor STR aktif wajib diisi"),
  sippNumber: z.string().min(5, "Nomor SIPP/SIP wajib diisi"),
  type: z.enum(PRACTITIONER_TYPES),
  specialization: z
    .string()
    .min(3, "Bidang peminatan/spesialisasi wajib diisi"),
});

