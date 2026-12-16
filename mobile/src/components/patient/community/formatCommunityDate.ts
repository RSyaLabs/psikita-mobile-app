/** Format ISO timestamps for community posts while preserving preformatted labels. */
export function formatCommunityDate(value?: string | null): string {
  const trimmed = value?.trim();
  if (!trimmed) {
    return "Waktu belum tersedia";
  }
  const timestamp = Date.parse(trimmed);
  if (!Number.isFinite(timestamp) || !/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed;
  }
  return new Date(timestamp).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
