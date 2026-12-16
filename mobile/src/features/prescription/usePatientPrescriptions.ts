import { useIsFocused } from "@react-navigation/native";
import { usePatientResultDetail, usePatientResults } from "@/hooks/useApiQueries";
import { hasActivePrescription, redemptionCode } from "../session-results/prescription";
import { useExpiryRefresh } from "@/shared/hooks/useExpiryRefresh";

export function usePatientPrescriptions(consultationId: string | undefined) {
  const focused = useIsFocused();
  const id = typeof consultationId === "string" ? consultationId.trim() : "";
  const scoped = consultationId !== undefined;
  // Only the published list is guaranteed to filter unpublished sessions on older Core builds.
  const list = usePatientResults({ enabled: focused && (!scoped || !!id) });
  const published = list.data?.find(item => item.consultationId === id);
  const eligible = !!published && hasActivePrescription(published);
  const request = focused && scoped && eligible && list.isSuccess && !list.isFetching;
  const detail = usePatientResultDetail(request ? id : undefined);
  const selected = request && detail.isSuccess && !detail.isFetching &&
    detail.data.consultationId === id ? detail.data : undefined;
  const listed = scoped ? (published ? [published] : []) : (list.data ?? []);
  const now = Date.now();
  const nextExpiry = listed.reduce<number>((next, item) => {
    const expiry = Date.parse(item.prescriptionExpiresAt ?? "");
    return item.prescriptionStatus === "ACTIVE" && expiry > now ? Math.min(next, expiry) : next;
  }, Infinity);
  useExpiryRefresh(Number.isFinite(nextExpiry) ? new Date(nextExpiry).toISOString() : undefined);
  useExpiryRefresh(selected?.prescriptionExpiresAt);

  const prescriptionResults = scoped
    ? selected && hasActivePrescription(selected) ? [selected] : []
    : (list.data ?? []).filter(item => hasActivePrescription(item))
        .sort((a, b) => Date.parse(b.sessionDate) - Date.parse(a.sessionDate));

  return {
    scoped,
    id,
    prescriptionResults,
    code: redemptionCode(selected, id),
    isLoading: list.isLoading || (scoped && (list.isFetching || detail.isFetching)),
    isError: list.isError || (request && detail.isError) || (scoped && !id),
    error: list.error ?? detail.error,
    retry: () => {
      if (request) void detail.refetch();
      else void list.refetch();
    },
  };
}
