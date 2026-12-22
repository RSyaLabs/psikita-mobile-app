import { bankStatus } from "@/features/practitioner/bankStatus";
import { ErrorState, LoadingState } from "@/components/common/AsyncState";
import { actionErrorMessage } from "@/utils/action-error-message";
import React, { useState, useEffect, useCallback } from "react";
import { Alert, BackHandler } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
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
} from "@/hooks/queries/payout";
import { usePractitionerProfile } from "@/hooks/queries/practitioner";
import { queryKeys } from "@/hooks/useQueryKeys";
import { payoutService } from "@/api/payout.service";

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
  }>();

  const initialView: PayoutView = params.view || "earnings";
  const [activeView, setActiveView] = useState<PayoutView>(initialView);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setActiveView(params.view || "earnings");
  }, [params.view]);

  const bank = usePayoutBankAccountQuery({});
  const bankData = bank.data;
  const { data: earningsData, isLoading: isEarningsLoading, isError, refetch } =
    useMyEarningsQuery({});
  const { data: taxProfileData } = useMyTaxProfileQuery({});
  const { data: practitionerProfile } = usePractitionerProfile();
  const saveBankMutation = useSavePayoutBankAccountMutation();

  const formatIdr = (amount?: number | null) => {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "—";
    return `Rp ${Math.round(amount).toLocaleString("id-ID")}`;
  };

  const [npwp, setNpwp] = useState("");
  const [taxAgreed, setTaxAgreed] = useState(false);
  const [isTaxSaving, setIsTaxSaving] = useState(false);

  useEffect(() => {
    if (!npwp && practitionerProfile?.taxIdentificationNumber) {
      setNpwp(practitionerProfile.taxIdentificationNumber);
    }
  }, [npwp, practitionerProfile?.taxIdentificationNumber]);

  const savedNpwp = React.useRef<string>();
  const savingTax = React.useRef(false);

  const leaveSubviewOrEarnings = useCallback(() => {
    if (activeView === "payout-detail") {
      setActiveView("payout-history");
      return;
    }
    if (params.view && activeView === params.view) {
      safeNavigateBack(_router, ROUTES.PRACTITIONER.HISTORY);
      return;
    }
    setActiveView("earnings");
  }, [activeView, params.view, _router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (activeView !== "earnings") {
          leaveSubviewOrEarnings();
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [activeView, leaveSubviewOrEarnings]),
  );



  const bankStatusLabel = bank.isError ? "Gagal dimuat · Coba lagi" :
    bank.isPending ? "Memeriksa rekening…" : bankStatus(bankData?.status) + " ›";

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
    return items;
  }, [earningsData]);

  const selectedItem = payoutItems.find(item => item.id === selectedId);
  const selectedRow = earningsData?.payoutHistory.find(row => row.itemId === selectedId);
  const showDetail = !isError && activeView === "payout-detail" && selectedItem && selectedRow;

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
    if (saveBankMutation.isPending) return;

    try {
      await saveBankMutation.mutateAsync(data);
      haptics.success();
      Alert.alert("Rekening Disimpan", "Rekening bank berhasil diajukan untuk verifikasi.");
      leaveSubviewOrEarnings();
    } catch (err: unknown) {
      haptics.error();
      Alert.alert(
        "Gagal Menyimpan Rekening",
        actionErrorMessage(err, "Periksa kembali data rekening Anda."),
      );
    }
  };

  const handleSaveTax = async (data: {
    npwp: string;
    agreed: boolean;
  }) => {
    if (savingTax.current) return;

    if (!data.agreed) {
      haptics.error();
      Alert.alert("Persetujuan Diperlukan", "Anda wajib menyetujui perjanjian pencairan insentif.");
      return;
    }

    savingTax.current = true;
    setIsTaxSaving(true);
    try {
      if (savedNpwp.current !== data.npwp) {
        await payoutService.submitTaxProfile({ npwp: data.npwp });
        savedNpwp.current = data.npwp;
        setNpwp(data.npwp);
        setTaxAgreed(false);
        void queryClient.invalidateQueries({ queryKey: queryKeys.payout.taxProfile() });
      }
      await payoutService.acceptPayoutAgreement();
      queryClient.invalidateQueries({ queryKey: queryKeys.payout.taxProfile() });
      queryClient.invalidateQueries({ queryKey: queryKeys.payout.all });
      haptics.success();
      setNpwp(data.npwp);
      setTaxAgreed(true);
      Alert.alert("Profil Pajak Disimpan", "NPWP dan persetujuan pencairan telah tersimpan.");
      leaveSubviewOrEarnings();
    } catch (err: unknown) {
      haptics.error();
      if (savedNpwp.current === data.npwp) {
        Alert.alert("NPWP tersimpan", "Persetujuan belum terkonfirmasi. Ketuk Simpan lagi untuk mengulang persetujuan.");
        return;
      }
      Alert.alert(
        "Gagal Menyimpan Profil Pajak",
        actionErrorMessage(err, "Terjadi kendala saat menyimpan profil pajak."),
      );
    } finally {
      savingTax.current = false;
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
            loading={isEarningsLoading}
            onRetry={isError ? () => void refetch() : undefined}
            bankStatusLabel={bankStatusLabel}
            taxStatusLabel={taxStatusLabel}
            payoutAgreed={taxAgreed}
            onOpenBankAccount={() => bank.isError ? void bank.refetch() : setActiveView("bank-account")}
            onOpenTaxProfile={() => setActiveView("tax-profile")}
            onOpenPayoutHistory={() => setActiveView("payout-history")}
          />
        )}

        {(activeView === "payout-history" || (activeView === "payout-detail" && !showDetail)) && (
          <PayoutHistoryListView
            items={payoutItems}
            loading={isEarningsLoading}
            onRetry={isError ? () => void refetch() : undefined}
            onSelectPayout={(item) => {
              setSelectedId(item.id);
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

        {showDetail && selectedItem && selectedRow && (
          <PayoutDetailView
            amount={selectedItem.amount}
            period={selectedItem.period}
            statusLabel={selectedItem.badgeText}
            deductionsAmount={formatIdr(selectedRow.pph21 + selectedRow.bpjs + selectedRow.payoutFee)}
            onContactSupport={openPractitionerSupport}
            onBack={() => setActiveView("payout-history")}
          />
        )}

        {activeView === "tax-profile" && (
          <TaxProfileAgreementView
            initialNpwp={npwp}
            initialAgreed={taxAgreed}
            isSaving={isTaxSaving}
            onSave={(data) => {
              void handleSaveTax(data);
            }}
            onOpenTerms={openPractitionerSupport}
            onBack={leaveSubviewOrEarnings}
          />
        )}

        {activeView === "bank-account" && (
          bank.isError ? <ErrorState fullScreen label="Rekening gagal dimuat" onRetry={() => void bank.refetch()} onBack={leaveSubviewOrEarnings} /> :
          bank.isPending ? <LoadingState fullScreen label="Memeriksa rekening" onBack={leaveSubviewOrEarnings} /> :
          <BankAccountFormView
            initialBankCode={bankData?.bankCode || ""}
            initialAccountNumber={bankData?.accountNumber || ""}
            initialAccountName={bankData?.accountName || ""}
            isVerified={bankData?.status === "VERIFIED"}
            isSaving={saveBankMutation.isPending}
            onSave={(data) => {
              void handleSaveBank(data);
            }}
            onCancel={leaveSubviewOrEarnings}
          />
        )}
      </Box>

      {activeView === "earnings" && (
        <PractitionerTabBar activeTab="pendapatan" />
      )}
    </SafeAreaView>
  );
}
