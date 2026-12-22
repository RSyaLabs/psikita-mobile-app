import { z } from "zod";

// Match Core's CreatePrescriptionDto without transforming server identifiers.
const prescriptionId = z.string().regex(
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|[0-7][0-9A-HJKMNP-TV-Z]{25})$/i,
);
export const prescriptionConsultationIdSchema = prescriptionId;
export const medicationIdSchema = prescriptionId;

const selection = z.object({ id: z.string().min(1), name: z.string().min(1) });
const line = z.object({
  dosage: z.string(), frequency: z.string(), duration: z.string(),
  refill: z.string(), instructions: z.string(), indication: z.string(),
});
export const blankLine = {
  dosage: "", frequency: "", duration: "", refill: "", instructions: "", indication: "",
};

const schema = z.object({
  kind: z.enum(["prescription", "referral"]),
  term: z.string(),
  choice: selection.optional(),
  reason: selection.optional(),
  description: z.string(),
  priority: z.boolean().optional(),
  line,
  items: z.array(line.extend({ medicine: selection })),
  uncertain: z.boolean(),
});

export type DocumentDraft = z.infer<typeof schema>;

export function newDocumentDraft(kind: DocumentDraft["kind"]): DocumentDraft {
  return { kind, term: "", description: "", line: blankLine, items: [], uncertain: false };
}

export function readDocumentDraft(value: unknown) {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function fieldHint(message: string, count: number) {
  if (/\bconsultationId\b/i.test(message)) {
    return "Sesi belum dapat dikaitkan dengan resep. Periksa kembali sesi atau hubungi bantuan.";
  }
  const match = /\bitems(?:\.(\d+)|\[(\d+)\])\.(\w+)\b/i.exec(message);
  if (!match) return;
  const index = Number(match[1] ?? match[2]);
  if (!Number.isSafeInteger(index) || index >= count) return;
  const labels = new Map([
    ["frequency", "frekuensi"],
    ["dosage", "dosis dan satuan"], ["duration", "lama penggunaan"],
    ["refill", "jumlah pengulangan"], ["instructions", "petunjuk penggunaan"],
    ["indication", "indikasi"],
  ]);
  if (match[3] === "medicationId") return `Pilihan obat ke-${index + 1} belum dapat diproses. Hubungi bantuan.`;
  const label = labels.get(match[3]);
  if (label) return `Periksa ${label} pada obat ke-${index + 1}.`;
}

export function prescriptionValidationHint(message: string, count: number, fields?: unknown) {
  if (Array.isArray(fields)) {
    const hints = new Set<string>();
    for (const field of fields) {
      const hint = typeof field === "string" && fieldHint(field, count);
      if (hint) hints.add(hint);
    }
    if (hints.size) return [...hints].join(" ");
  }
  return fieldHint(message, count);
}
