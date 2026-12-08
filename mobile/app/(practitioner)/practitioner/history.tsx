import React, { useState, useEffect } from "react";
import { Alert } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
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
  useMyStatementsQuery,
} from "@/hooks/queries/payout";
import { useConsultations } from "@/hooks/queries/consultation";
import { queryKeys } from "@/hooks/useQueryKeys";
import { payoutService } from "@/api/payout.service";
import { ApiError } from "@/api/client";
import { ROUTES } from "@/constants/routes";
import { haptics, safeNavigateBack } from "@/utils";

type PayoutView =
  | "earnings"
  | "payout-history"
  | "payout-detail"
  | "tax-profile"
  | "bank-account";

export default function PractitionerHistoryScreen() {
  const _router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    view?: PayoutView;
    guest?: string;
  }>();

  const isGuest = params.guest === "true";
  const initialView: PayoutView = params.view || "earnings";
  const [activeView, setActiveView] = useState<PayoutView>(initialView);
  const [selectedPayout, setSelectedPayout] = useState<PayoutHistoryItem | null>(null);

  useEffect(() => {
    setActiveView(params.view || "earnings");
  }, [params.view]);

  const { data: bankData } = usePayoutBankAccountQuery({ enabled: !isGuest });
  const { data: earningsData, isLoading: isEarningsLoading } =
    useMyEarningsQuery({ enabled: !isGuest });
  const { data: taxProfileData } = useMyTaxProfileQuery({ enabled: !isGuest });
  const { data: statementsData } = useMyStatementsQuery({ enabled: !isGuest });
  const { data: consultations } = useConsultations({ enabled: !isGuest });
  const saveBankMutation = useSavePayoutBankAccountMutation();

  const formatIdr = (amount?: number | null) => {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
    return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
  };

  const [npwp, setNpwp] = useState("");
  const [taxStatus, setTaxStatus] = useState("TK/0 - Tidak Kawin");
  const [taxAgreed, setTaxAgreed] = useState(false);
  const [isTaxSaving, setIsTaxSaving] = useState(false);

  useEffect(() => {
    if (taxProfileData?.npwpVerified) {
      setTaxAgreed(true);
    }
  }, [taxProfileData?.npwpVerified]);

  const bankStatusLabel =
    bankData?.status === "VERIFIED"
      ? "Terverifikasi ›"
      : bankData?.status === "PENDING"
        ? "Menunggu verifikasi ›"
        : "Belum diatur ›";

  const taxStatusLabel = taxProfileData?.npwpVerified
    ? "Terverifikasi ›"
    : npwp
      ? "Lengkap ›"
      : "Belum dilengkapi ›";

  const payoutItems: PayoutHistoryItem[] = React.useMemo(() => {
    const items: PayoutHistoryItem[] = [];
    for (const row of earningsData?.payoutHistory ?? []) {
      const normalizedStatus: PayoutHistoryItem["status"] =
        row.status === "PAID_OUT" || row.status === "PAID" || row.status === "SETTLED"
          ? "PAID"
          : row.status === "FAILED" || row.status === "VOID"
            ? "FAILED"
            : "PROCESSING";
      const badgeText =
        normalizedStatus === "PAID"
          ? "Dibayar"
          : normalizedStatus === "FAILED"
            ? "Gagal"
            : "Diproses";
      const formattedAmount = formatIdr(row.takeHome);
      items.push({
        id: row.itemId,
        period: `Periode ${row.period}`,
        amount: formattedAmount,
        statusText: `${formattedAmount} · Potongan Rp ${Math.round(row.pph21 + row.bpjs + row.payoutFee).toLocaleString("id-ID")}`,
        badgeText,
        status: normalizedStatus,
      });
    }
    if (items.length === 0 && statementsData && statementsData.length > 0) {
      for (const st of statementsData) {
        items.push({
          id: st.id,
          period: `Statement ${st.period}`,
          amount: earningsData ? formatIdr(earningsData.summary.paidOut) : "Rp 0",
          statusText: `Dokumen ${st.status} (${st.templateVersion})`,
          badgeText: st.status === "FINAL" ? "Final" : "Siap",
          status: "PAID",
        });
      }
    }
    return items;
  }, [earningsData, statementsData]);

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
    taxStatus: string;
    agreed: boolean;
  }) => {
    if (isGuest) {
      haptics.success();
      setNpwp(data.npwp);
      setTaxStatus(data.taxStatus);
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
      queryClient.invalidateQueries({ queryKey: queryKeys.payout.taxProfile() });
      queryClient.invalidateQueries({ queryKey: queryKeys.payout.all });
      haptics.success();
      setNpwp(data.npwp);
      setTaxStatus(data.taxStatus);
      setTaxAgreed(true);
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
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <Box className="flex-1">
        {activeView === "earnings" && (
          <PractitionerEarningsView
            transferredAmount={
              isEarningsLoading
                ? "—"
                : earningsData
                  ? formatIdr(earningsData.summary.paidOut)
                  : "—"
            }
            recordedAmount={
              earningsData ? formatIdr(earningsData.summary.totalGross) : "—"
            }
            withheldAmount={
              earningsData
                ? formatIdr(
                    earningsData.summary.locked +
                      earningsData.summary.withheldTotal,
                  )
                : "—"
            }
            eligibleAmount={
              earningsData ? formatIdr(earningsData.summary.available) : "—"
            }
            paidAmount={
              earningsData ? formatIdr(earningsData.summary.paidOut) : "—"
            }
            bankStatusLabel={bankStatusLabel}
            taxStatusLabel={taxStatusLabel}
            payoutAgreed={taxAgreed}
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
            onBack={() =>
              params.view === "payout-history"
                ? safeNavigateBack(_router, ROUTES.PRACTITIONER.HISTORY)
                : setActiveView("earnings")
            }
          />
        )}

        {activeView === "payout-detail" && (
          <PayoutDetailView
            amount={selectedPayout?.amount || "Rp 0"}
            period={selectedPayout?.period || "Periode berjalan"}
            statusLabel={selectedPayout?.badgeText || "Diproses"}
            includedSessionsCount={
              consultations?.filter((c) => c.status === "FINISHED").length ?? 0
            }
            bankAccountMasked={
              bankData?.accountNumber
                ? `**** ${bankData.accountNumber.slice(-4)}`
                : undefined
            }
            onContactSupport={openPractitionerSupport}
            onBack={() => setActiveView("payout-history")}
          />
        )}

        {activeView === "tax-profile" && (
          <TaxProfileAgreementView
            initialNpwp={npwp}
            initialTaxStatus={taxStatus}
            initialAgreed={taxAgreed}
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
            initialBankCode={bankData?.bankCode || "014"}
            initialAccountNumber={bankData?.accountNumber || ""}
            initialAccountName={bankData?.accountName || ""}
            isVerified={bankData?.status === "VERIFIED"}
            isSaving={saveBankMutation.isPending}
            onSave={(data) => {
              void handleSaveBank(data);
            }}
            onCancel={() =>
              params.view === "bank-account"
                ? safeNavigateBack(_router, ROUTES.PRACTITIONER.HISTORY)
                : setActiveView("earnings")
            }
          />
        )}
      </Box>

      {activeView === "earnings" && (
        <PractitionerTabBar activeTab="pendapatan" />
      )}
    </SafeAreaView>
  );
}
