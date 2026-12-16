import { z } from "zod";

export const phoneSchema = z.string().trim().transform(value => value.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\+62|62|0)8[0-9]{8,11}$/, "Masukkan nomor ponsel Indonesia yang valid."));
const address = z.string().trim().min(5, "Lengkapi alamat domisili.").max(2000, "Alamat terlalu panjang.");
const name = z.string().trim().min(1).max(255);

export const patientRegistration = z.object({
  firstName: name,
  lastName: name,
  birthDate: z.string().date(),
  gender: z.enum(["MALE", "FEMALE"]),
  nik: z.string().trim().regex(/^\d{16}$/),
  phoneNumber: phoneSchema,
  address,
  medicalRecordNumber: z.preprocess(
    value => typeof value === "string" && !value.trim() ? undefined : value,
    z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,32}$/,
      "Isi nomor rekam medis dengan 4–32 huruf, angka atau tanda hubung.").optional(),
  ),
  healthCoverageType: z.literal("BPJS").optional(),
  healthInsuranceId: z.string().trim().regex(/^\d+$/, "Masukkan nomor peserta BPJS Kesehatan.").optional(),
});

export const patientContactUpdate = z.object({
  phoneNumber: phoneSchema.optional(),
  address: address.optional(),
}).strict().refine(data => !!data.phoneNumber || !!data.address);

export function samePhone(a: string, b: string) {
  const local = (value: string) => value.replace(/[\s-]/g, "").replace(/^\+?62/, "0");
  return local(a) === local(b);
}
