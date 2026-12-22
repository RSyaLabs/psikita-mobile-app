const levels = new Map([
  ["GREEN", "Hijau"], ["YELLOW", "Kuning"], ["RED", "Merah"],
  ["ROUTINE", "Rutin"], ["PRIORITY", "Prioritas"], ["CRITICAL", "Kritis"],
]);
const decisions = new Map([
  ["PENDING", "Menunggu keputusan"], ["COUNSELING", "Konseling"],
  ["CRISIS", "Krisis"], ["COMPLETED", "Selesai"],
]);

export function presentTriage(patientId: string | null | undefined, record?: {
  patientId: string; score: number; hasRedFlags: boolean;
  createdAt?: string; questionnaireType: string; level: string; disposition: string;
}) {
  if (!patientId || record?.patientId !== patientId) return undefined;
  const date = record.createdAt ? new Date(record.createdAt) : undefined;
  return {
    recordedAt: date && Number.isFinite(date.getTime())
      ? date.toLocaleString("id-ID", {
          day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
        })
      : undefined,
    levelLabel: levels.get(record.level.toUpperCase()) ?? "Belum tersedia",
    decisionLabel: decisions.get(record.disposition.toUpperCase()) ?? "Belum tersedia",
    hasRedFlags: record.hasRedFlags,
    score: record.score,
    questionnaireType: record.questionnaireType,
  };
}
