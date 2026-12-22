import { useQuery } from "@tanstack/react-query";
import { refundService } from "@/api/refund.service";
import { Button, ButtonText, ScrollView, Text } from "@/components/ui";
import { actionErrorMessage } from "@/utils/action-error-message";
import { EmptyState } from "@/components/common";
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

type RefundSelection = {
  id: string;
  paymentId: string;
  orderType: string;
  amount: number;
  label: string;
};

function RefundFlow({ params }: { params: RefundParams }) {
  const router = useRouter();
  const [referenceNumber, setReferenceNumber] = useState(typeof params.caseId === "string" ? params.caseId.trim() : "");
  const [selection, select] = useState<RefundSelection>();
  const currentStep = referenceNumber || params.step === "status" ? "status" : "request";
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const requestMutation = useRequestRefundMutation();
  const query = useRefundCaseQuery(referenceNumber);
  const refundDetail = query.data?.id === referenceNumber &&
    (!(params.paymentId || selection?.paymentId) || query.data.paymentId === (params.paymentId || selection?.paymentId)) ? query.data : undefined;
  const date = new Date(refundDetail?.createdAt ?? "");
  const submissionDate = Number.isFinite(date.getTime())
    ? date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
    : "—";

  const handleSubmitRefund = async () => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      if (!selection || !params.consultationId) return;
      const { paymentId } = selection;
      const order = await paymentService.getCurrentBillingOrder(params.consultationId, { forceRefresh: true });
      if (!order || order.consultationId !== params.consultationId || order.id !== selection.id ||
          order.orderType !== selection.orderType || order.paymentId !== paymentId || order.totalAmount !== selection.amount ||
          order.paymentStatus !== "PAID" || order.payerType !== "SELF_PAY") {
        select(undefined);
        Alert.alert("Tagihan berubah", "Periksa lagi transaksi yang ingin Anda ajukan.");
        return;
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

  const hasSession = typeof params.consultationId === "string" && params.consultationId.trim() !== "";
  const hasPayment = typeof params.paymentId === "string" && /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(params.paymentId.trim());
  const invalidRequest = !hasSession ||
    (params.paymentId != null && !hasPayment) || (params.consultationId != null && !hasSession);
  if (currentStep === "request" ? invalidRequest : !referenceNumber) {
    return <EmptyState fullScreen onBack={handleReturnToSessions}
      label={currentStep === "request" ? "Transaksi tidak ditemukan" : "Pengajuan tidak ditemukan"}
      description="Pilih sesi di riwayat untuk melihat detail pembayaran."
      actionLabel="Buka daftar sesi" onAction={() => router.replace(ROUTES.PATIENT.HISTORY)} />;
  }

  if (currentStep === "request" && !selection) {
    return <RefundTransactions consultationId={params.consultationId!} paymentId={params.paymentId}
      onBack={handleReturnToSessions} onSelect={select}
      onStatus={(caseId, paymentId) => router.push({
        pathname: ROUTES.PATIENT.REFUNDS, params: { step: "status", caseId, paymentId },
      })} />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      {/* View 1: Screen 55 (RW4 · Ajukan pengembalian dana) */}
      {currentStep === "request" && (
        <RefundRequestView
          onBack={handleReturnToSessions}
          transaction={selection?.label}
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

function RefundTransactions({ consultationId, paymentId, onBack, onSelect, onStatus }: {
  consultationId: string;
  paymentId?: string;
  onBack: () => void;
  onSelect: (choice: RefundSelection) => void;
  onStatus: (caseId: string, paymentId: string) => void;
}) {
  const router = useRouter();
  const billing = useQuery({
    queryKey: ["refundOrder", consultationId],
    queryFn: ({ signal }) => paymentService.getCurrentBillingOrder(consultationId, { signal, forceRefresh: true }),
    retry: false,
    refetchOnMount: "always",
  });
  const cases = useQuery({
    queryKey: ["refunds", "list"],
    queryFn: () => refundService.getRefundCases(),
    refetchOnMount: "always",
    retry: false,
  });
  const order = billing.data;
  const id = order?.paymentId;
  const kind = order?.orderType === "INITIAL" ? "Konsultasi awal"
    : order?.orderType === "EXTENSION" ? "Perpanjangan"
    : order?.orderType === "FOLLOW_UP" ? "Sesi lanjutan" : undefined;
  const existing = cases.data?.items.find(item => item.paymentId === id);
  const loading = billing.isFetching || cases.isFetching;
  const label = `${kind} · Rp ${order?.totalAmount.toLocaleString("id-ID")} · ${id}`;
  return (
    <SafeAreaView className="flex-1 bg-background">
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
        <Button variant="outline" onPress={onBack}><ButtonText>Kembali</ButtonText></Button>
        <Text bold>Pengembalian dana</Text>
        {loading ? <Text>Memeriksa transaksi…</Text> : <>
          {billing.isError || cases.isError ? (
            <Button onPress={() => { void billing.refetch(); void cases.refetch(); }}>
              <ButtonText>Periksa lagi</ButtonText>
            </Button>
          ) : order && id && kind && (!paymentId || id === paymentId) &&
              order.consultationId === consultationId && order.paymentStatus === "PAID" &&
              order.payerType === "SELF_PAY" ? <>
            <Text>{label}</Text>
            <Button onPress={() => existing ? onStatus(existing.id, id)
              : onSelect({ id: order.id, orderType: order.orderType, paymentId: id, amount: order.totalAmount, label })}>
              <ButtonText>{existing ? "Lihat status pengajuan" : "Pilih transaksi ini"}</ButtonText>
            </Button>
          </> : <Text>Belum ada transaksi yang bisa diajukan.</Text>}
          <Text>Hanya tagihan terakhir yang tersedia.</Text>
          <Button variant="outline" onPress={() => router.push(ROUTES.PATIENT.HELP)}>
            <ButtonText>Bantuan untuk transaksi lain</ButtonText>
          </Button>
          {!cases.isError && !!cases.data?.items.length && <Text bold>Pengajuan dari semua sesi</Text>}
          {!cases.isError && cases.data?.items.map(item => (
            <Button key={item.id} variant="outline" className="h-auto min-h-[52px] py-3"
              onPress={() => onStatus(item.id, item.paymentId)}>
              <ButtonText>{refundStatusLabel(item.status)} · {item.paymentId}</ButtonText>
            </Button>
          ))}
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}
