import { actionErrorMessage } from "@/utils/action-error-message";
import { refundStatusLabel } from "@/features/refund/status";
import React, { useRef, useState } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  RefundRequestView,
  RefundStatusView,
} from "@/components/patient/history";
import { useRequestRefundMutation, useRefundCaseQuery } from "@/hooks/useApiQueries";
import { paymentService } from "@/api/payment.service";

import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";

export default function PatientRefundsScreen() {
  const params = useLocalSearchParams<RefundParams>();
  return <RefundFlow key={JSON.stringify([params.step, params.caseId, params.consultationId, params.paymentId])} params={params} />;
}

type RefundParams = {
  step?: string;
  consultationId?: string;
  paymentId?: string;
  caseId?: string;
};

function RefundFlow({ params }: { params: RefundParams }) {
  const router = useRouter();
  const [referenceNumber, setReferenceNumber] = useState(params.caseId?.trim() ?? "");
  const currentStep = referenceNumber || params.step === "status" ? "status" : "request";
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const requestMutation = useRequestRefundMutation();
  const query = useRefundCaseQuery(referenceNumber);
  const refundDetail = query.data?.id === referenceNumber &&
    (!params.paymentId || query.data.paymentId === params.paymentId) ? query.data : undefined;
  const date = new Date(refundDetail?.createdAt ?? "");
  const submissionDate = Number.isFinite(date.getTime())
    ? date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
    : "—";

  const handleSubmitRefund = async () => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      let paymentId = params.paymentId?.trim();
      if (params.consultationId) {
        const order = await paymentService.getCurrentBillingOrder(params.consultationId, { forceRefresh: true });
        if (!order || order.consultationId !== params.consultationId ||
            (paymentId && paymentId !== order.paymentId)) {
          Alert.alert("Transaksi tidak sesuai", "Buka kembali detail transaksi dari riwayat sesi.");
          return;
        }
        paymentId = order.paymentId?.trim();
      }
      if (!paymentId || !/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(paymentId)) {
        Alert.alert("Transaksi belum tersedia", "Buka pengajuan melalui riwayat pembayaran Anda.");
        return;
      }
      const res = await requestMutation.mutateAsync({ paymentId, idempotencyKey: `refund-${paymentId}` });
      if (!res?.id || res.paymentId !== paymentId) {
        Alert.alert("Pengajuan belum terkonfirmasi", "Periksa kembali riwayat transaksi Anda.");
        return;
      }
      setReferenceNumber(res.id);
      haptics.success();
    } catch (err: unknown) {
      haptics.error();
      Alert.alert("Pengajuan belum terkonfirmasi", actionErrorMessage(err, "Silakan coba lagi."));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };

  const handleReturnToSessions = () => {
    haptics.light();
    safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* View 1: Screen 55 (RW4 · Ajukan pengembalian dana) */}
      {currentStep === "request" && (
        <RefundRequestView
          onBack={handleReturnToSessions}
          onSubmit={handleSubmitRefund}
          isSubmitting={busy}
        />
      )}

      {/* View 2: Screen 56 (RW5 · Status pengembalian dana) */}
      {currentStep === "status" && (
        <RefundStatusView
          statusLabel={query.isFetching ? "Memuat status…" : query.isError ? "Gagal memuat status" : refundStatusLabel(refundDetail?.status)}
          onRefresh={referenceNumber && !query.isFetching ? () => void query.refetch() : undefined}
          referenceNumber={referenceNumber || "—"}
          submissionDate={submissionDate}
          requestedAmount={
            refundDetail?.quote?.netRefund != null
              ? `Rp ${refundDetail.quote.netRefund.toLocaleString("id-ID")}`
              : "-"
          }
          onBack={handleReturnToSessions}
          onContactSupport={() => {
            haptics.selection();
            router.push(ROUTES.PATIENT.HELP as any);
          }}
          onReturnToSessions={handleReturnToSessions}
        />
      )}
    </SafeAreaView>
  );
}
