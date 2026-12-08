import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Box } from "@/components/ui";
import { PractitionerTabBar } from "@/components/navigation/PractitionerTabBar";
import {
  PractitionerEarningsView,
  PayoutHistoryListView,
  PayoutDetailView,
  TaxProfileAgreementView,
  BankAccountFormView,
  PayoutHistoryItem,
} from "@/components/practitioner/payout";
import {
  usePayoutBankAccountQuery,
  useSavePayoutBankAccountMutation,
  useMyEarningsQuery,
  useMyTaxProfileQuery,
} from "@/hooks/queries/payout";
import { payoutService } from "@/api/payout.service";
import { ApiError } from "@/api/client";
import { haptics } from "@/utils";
import { useAuth } from "@/hooks/useAuth";

const currencyFormatters = new Map<string, Intl.NumberFormat>();

function formatCurrencyAmount(amount: number, currency: string): string {
  if (!Number.isFinite(amount)) return "—";
  const normalizedCurrency = currency.trim().toUpperCase() || "IDR";
  let formatter = currencyFormatters.get(normalizedCurrency);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: normalizedCurrency,
        maximumFractionDigits: 0,
      });
      currencyFormatters.set(normalizedCurrency, formatter);
    } catch {
      return `${normalizedCurrency} ${amount.toLocaleString("id-ID")}`;
    }
  }
  return formatter.format(amount);
}

type PayoutView =
  | "earnings"
  | "payout-history"
  | "payout-detail"
  | "tax-profile"
  | "bank-account";

export default function PractitionerHistoryScreen() {
  const _router = useRouter();
  const params = useLocalSearchParams<{
    view?: PayoutView;
    guest?: string;
  }>();

  const isGuest = params.guest === "true";
  const { user } = useAuth();
  const isQueriesEnabled = Boolean(user) && !isGuest;
  const initialView: PayoutView = params.view || "earnings";
  const [activeView, setActiveView] = useState<PayoutView>(initialView);
  const [selectedPayout, setSelectedPayout] = useState<PayoutHistoryItem | null>(null);

  useEffect(() => {
    if (params.view) {
      setActiveView(params.view);
    }
  }, [params.view]);

  const bankAccountQuery = usePayoutBankAccountQuery({
    enabled: isQueriesEnabled,
  });
  const bankData = bankAccountQuery.data;
  const earningsQuery = useMyEarningsQuery({ enabled: isQueriesEnabled });
  const earningsData = earningsQuery.data;
  const taxProfileQuery = useMyTaxProfileQuery({ enabled: isQueriesEnabled });
  const taxProfileData = taxProfileQuery.data;
  const saveBankMutation = useSavePayoutBankAccountMutation();

  const formatIdr = (amount?: number | null, currency = "IDR") => {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
    return formatCurrencyAmount(amount, currency);
  };

  const [taxAgreed, setTaxAgreed] = useState<boolean | null>(null);
  const [isTaxSaving, setIsTaxSaving] = useState(false);

  const bankStatusLabel =
    bankAccountQuery.isLoading
      ? "Memuat status ›"
      : bankAccountQuery.isError && !bankData
        ? "Status tidak tersedia ›"
        : bankData?.status === "VERIFIED"
      ? "Terverifikasi ›"
      : bankData?.status === "PENDING"
        ? "Menunggu verifikasi ›"
        : bankData?.status === "NOT_CONFIGURED"
          ? "Belum diatur ›"
          : bankData?.status === "REJECTED"
            ? "Rekening ditolak ›"
            : bankData?.status === "REVOKED"
              ? "Rekening dicabut ›"
              : "Status tidak tersedia ›";

  const taxStatusLabel = taxProfileQuery.isLoading
    ? "Memuat status ›"
    : taxProfileQuery.isError && !taxProfileData
      ? "Status tidak tersedia ›"
      : taxProfileData?.npwpVerified
        ? "Terverifikasi ›"
        : taxProfileData?.configured
          ? "Menunggu verifikasi ›"
          : "Belum dilengkapi ›";

  const payoutItems: PayoutHistoryItem[] = React.useMemo(() => {
    return (earningsData?.items ?? []).map((row) => {
      const kindLabel =
        row.kind === "SESSION"
          ? "Sesi konsultasi"
          : row.kind === "OVERTIME"
            ? "Perpanjangan sesi"
            : row.kind === "REFUND_CLAWBACK"
              ? "Penyesuaian refund"
              : "Penyesuaian saldo";
      const statusLabel =
        row.status === "PAID_OUT"
          ? "Dibayar"
          : row.status === "AVAILABLE"
            ? "Tersedia"
            : row.status === "LOCKED"
              ? "Dikunci"
              : row.status === "VOID"
                ? "Dibatalkan"
                : "Menunggu";
      const normalizedStatus: PayoutHistoryItem["status"] =
        row.status === "PAID_OUT"
          ? "PAID"
          : row.status === "VOID"
            ? "VOID"
            : "PROCESSING";
      const createdAt = new Date(row.createdAt);
      const releaseAt = new Date(row.releaseAt);
      const formattedDate = (date: Date) =>
        Number.isNaN(date.getTime())
          ? "Tanggal tidak tersedia"
          : date.toLocaleString("id-ID");

      return {
        id: row.id,
        period: formattedDate(createdAt),
        amount: formatIdr(row.amount, row.currency),
        statusText: `${kindLabel} · ${statusLabel}`,
        badgeText: statusLabel,
        status: normalizedStatus,
        kindLabel,
        referenceNumber: row.id,
        createdAtText: formattedDate(createdAt),
        releaseAtText: formattedDate(releaseAt),
      };
    });
  }, [earningsData]);

  const openPractitionerSupport = () => {
    haptics.selection();
    Alert.alert(
      "Pusat Bantuan Pencairan",
      "Hubungi tim keuangan mitra SeraPhany di finance@seraphany.id atau support@seraphany.id untuk pertanyaan pajak dan pencairan insentif.",
    );
  };

  const handleSaveBank = async (data: {
    bankCode: string;
    accountNumber: string;
    accountName: string;
  }) => {
    if (isGuest) {
      haptics.success();
      setActiveView("earnings");
      return;
    }

    if (bankAccountQuery.isLoading || bankAccountQuery.isError) {
      haptics.error();
      Alert.alert(
        "Status Rekening Belum Tersedia",
        "Kami belum dapat memastikan rekening yang tersimpan. Muat ulang sebelum mengirim perubahan.",
      );
      void bankAccountQuery.refetch();
      return;
    }

    try {
      await saveBankMutation.mutateAsync(data);
      haptics.success();
      Alert.alert("Rekening Disimpan", "Rekening bank berhasil diajukan untuk verifikasi.");
      setActiveView("earnings");
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Menyimpan Rekening",
        err instanceof Error ? err.message : "Periksa kembali data rekening Anda.",
      );
    }
  };

  const handleSaveTax = async (data: {
    npwp: string;
    agreed: boolean;
  }) => {
    if (isGuest) {
      haptics.success();
      setTaxAgreed(data.agreed);
      setActiveView("earnings");
      return;
    }

    if (!data.agreed) {
      haptics.error();
      Alert.alert("Persetujuan Diperlukan", "Anda wajib menyetujui perjanjian pencairan insentif.");
      return;
    }

    setIsTaxSaving(true);
    try {
      await payoutService.submitTaxProfile({ npwp: data.npwp });
      await payoutService.acceptPayoutAgreement();
      haptics.success();
      setTaxAgreed(true);
      void taxProfileQuery.refetch();
      Alert.alert("Profil Pajak Disimpan", "NPWP dan persetujuan pencairan telah tersimpan.");
      setActiveView("earnings");
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Menyimpan Profil Pajak",
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Terjadi kendala saat menyimpan profil pajak.",
      );
    } finally {
      setIsTaxSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <Box className="flex-1">
        {activeView === "earnings" && (
          <PractitionerEarningsView
            availableAmount={
              earningsData
                ? formatIdr(
                    earningsData.summary.available,
                    earningsData.currency,
                  )
                : "—"
            }
            pendingAmount={
              earningsData
                ? formatIdr(earningsData.summary.pending, earningsData.currency)
                : "—"
            }
            lockedAmount={
              earningsData
                ? formatIdr(earningsData.summary.locked, earningsData.currency)
                : "—"
            }
            paidAmount={
              earningsData
                ? formatIdr(earningsData.summary.paidOut, earningsData.currency)
                : "—"
            }
            bankStatusLabel={bankStatusLabel}
            taxStatusLabel={taxStatusLabel}
            payoutAgreed={taxAgreed}
            isLoading={
              earningsQuery.isLoading ||
              bankAccountQuery.isLoading ||
              taxProfileQuery.isLoading
            }
            hasError={
              earningsQuery.isError ||
              bankAccountQuery.isError ||
              taxProfileQuery.isError
            }
            hasData={
              earningsData !== undefined ||
              bankData !== undefined ||
              taxProfileData !== undefined
            }
            onRetry={() => {
              void Promise.allSettled([
                earningsQuery.refetch(),
                bankAccountQuery.refetch(),
                taxProfileQuery.refetch(),
              ]);
            }}
            onOpenBankAccount={() => setActiveView("bank-account")}
            onOpenTaxProfile={() => setActiveView("tax-profile")}
            onOpenPayoutHistory={() => setActiveView("payout-history")}
          />
        )}

        {activeView === "payout-history" && (
          <PayoutHistoryListView
            items={payoutItems}
            onSelectPayout={(item) => {
              setSelectedPayout(item);
              setActiveView("payout-detail");
            }}
            onOpenBankSettings={() => setActiveView("bank-account")}
            onOpenHelp={openPractitionerSupport}
            onBack={() => setActiveView("earnings")}
            isLoading={earningsQuery.isLoading}
            hasError={earningsQuery.isError}
            hasData={earningsData !== undefined}
            onRetry={() => void earningsQuery.refetch()}
          />
        )}

        {activeView === "payout-detail" && (
          <PayoutDetailView
            amount={selectedPayout?.amount || "—"}
            kindLabel={selectedPayout?.kindLabel || "Transaksi pendapatan"}
            referenceNumber={selectedPayout?.referenceNumber || "-"}
            createdAtText={selectedPayout?.createdAtText || "-"}
            releaseAtText={selectedPayout?.releaseAtText || "-"}
            statusLabel={selectedPayout?.badgeText || "Status tidak tersedia"}
            onContactSupport={openPractitionerSupport}
            onBack={() => setActiveView("payout-history")}
          />
        )}

        {activeView === "tax-profile" && (
          <TaxProfileAgreementView
            isConfigured={taxProfileData?.configured}
            isVerified={taxProfileData?.npwpVerified}
            isStatusLoading={taxProfileQuery.isLoading}
            hasStatusError={taxProfileQuery.isError}
            onRetryStatus={() => void taxProfileQuery.refetch()}
            initialAgreed={taxAgreed === true}
            isSaving={isTaxSaving}
            onSave={(data) => {
              void handleSaveTax(data);
            }}
            onOpenTerms={openPractitionerSupport}
            onBack={() => setActiveView("earnings")}
          />
        )}

        {activeView === "bank-account" && (
          <BankAccountFormView
            accountStatus={bankData?.status}
            isStatusLoading={bankAccountQuery.isLoading && !bankData}
            hasStatusError={bankAccountQuery.isError}
            onRetryStatus={() => void bankAccountQuery.refetch()}
            canSave={
              isGuest ||
              (!bankAccountQuery.isLoading &&
                !bankAccountQuery.isError &&
                bankData !== undefined)
            }
            isSaving={saveBankMutation.isPending}
            onSave={(data) => {
              void handleSaveBank(data);
            }}
            onCancel={() => setActiveView("earnings")}
          />
        )}
      </Box>

      {activeView === "earnings" && (
        <PractitionerTabBar activeTab="pendapatan" />
      )}
    </SafeAreaView>
  );
}
