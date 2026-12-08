import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { SafeAreaView } from "react-native-safe-area-context";
import { haptics } from "@/utils/haptics";
import { safeNavigateBack } from "@/utils/navigation";
import { getCapability } from "@/config/capabilities";
import { ApiError } from "@/api/client";
import { ROUTES } from "@/constants/routes";
import {
  PaymentInstructionVA,
  PaymentInstructionQRIS,
  PaymentEwalletSelect,
  PaymentInstructionEwallet,
  PaymentStatusChecking,
  PaymentInvoiceView,
  PaymentFailedView,
  PaymentExpiredView,
} from "@/components/patient/payment";
import {
  paymentService,
  isPaymentSettled,
  extractBillingGatewayChannelCode,
} from "@/api/payment.service";
import { buildSimulationPaymentResult } from "@/utils/payment-simulation";
import {
  useCreatePayment,
  usePaymentInvoice,
  useValidatedServerPaymentContext,
} from "@/hooks/useApiQueries";
import { PaymentResponseDto } from "@/types/api";

export type PaymentScreenMode =
  | "va"
  | "qris"
  | "ewallet-select"
  | "shopeepay"
  | "dana"
  | "checking"
  | "invoice"
  | "failed"
  | "expired";

function resolveStatusMode(status?: string): PaymentScreenMode | undefined {
  if (status === "checking") return "checking";
  if (status === "success") return "invoice";
  if (status === "failed") return "failed";
  if (status === "expired") return "expired";
  return undefined;
}

const VA_BANK_NAMES: Record<string, { bankLabel: string; methodLabel: string }> = {
  BCA: { bankLabel: "BANK BCA", methodLabel: "BCA Virtual Account" },
  BRI: { bankLabel: "BANK BRI", methodLabel: "BRI Virtual Account" },
  BSI: { bankLabel: "BANK BSI", methodLabel: "BSI Virtual Account" },
  BNI: { bankLabel: "BANK BNI", methodLabel: "BNI Virtual Account" },
  MANDIRI: { bankLabel: "BANK MANDIRI", methodLabel: "Mandiri Virtual Account" },
  PERMATA: { bankLabel: "BANK PERMATA", methodLabel: "Permata Virtual Account" },
  CIMB: { bankLabel: "BANK CIMB NIAGA", methodLabel: "CIMB Niaga Virtual Account" },
  DANAMON: { bankLabel: "BANK DANAMON", methodLabel: "Danamon Virtual Account" },
  SAMPOERNA: {
    bankLabel: "BANK SAHABAT SAMPOERNA",
    methodLabel: "Sahabat Sampoerna Virtual Account",
  },
};

function resolvePaymentChannelDisplay(rawChannel?: string): {
  bankLabel: string;
  methodLabel: string;
} {
  const code = (rawChannel || "").trim().toUpperCase();
  if (code.includes("QRIS_SHOPEEPAY")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS ShopeePay" };
  }
  if (code.includes("QRIS_NUSAPAY")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS Nusapay" };
  }
  if (code.includes("QRIS_NOBU")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS Nobu" };
  }
  if (code.includes("QRIS")) {
    return { bankLabel: "QRIS", methodLabel: "QRIS (Semua Pembayaran)" };
  }
  if (code.includes("SHOPEE")) {
    return { bankLabel: "SHOPEEPAY", methodLabel: "ShopeePay" };
  }
  if (code.includes("DANA")) {
    return { bankLabel: "DANA", methodLabel: "DANA" };
  }
  if (code.includes("OVO")) {
    return { bankLabel: "OVO", methodLabel: "OVO" };
  }
  for (const [key, labels] of Object.entries(VA_BANK_NAMES)) {
    if (code.includes(key)) {
      return labels;
    }
  }
  const vaSuffix = code.replace(/^VA[-_]?/, "").replace(/_/g, " ").trim();
  if (vaSuffix && code.startsWith("VA")) {
    return {
      bankLabel: `BANK ${vaSuffix}`,
      methodLabel: `${vaSuffix} Virtual Account`,
    };
  }
  return { bankLabel: "BANK BCA", methodLabel: "BCA Virtual Account" };
}

export default function PaymentRegularScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    doctorName?: string;
    consultationId?: string;
    method?: string;
    mode?: string;
    status?: string;
    guest?: string;
    simulation?: string;
    channelCode?: string;
    total?: string;
  }>();

  const isGuest = params.guest === "true";
  const [simulationOverride, setSimulationOverride] = useState(
    params.simulation === "true",
  );
  const isSimulationMode = isGuest || simulationOverride;
  const doctorName = Array.isArray(params.doctorName)
    ? params.doctorName[0]
    : params.doctorName || "Psikolog Klinis";
  const consultationId = Array.isArray(params.consultationId)
    ? params.consultationId[0]
    : params.consultationId;
  const initialMode = (
    Array.isArray(params.mode) ? params.mode[0] : params.mode
  ) as PaymentScreenMode | undefined;
  const initialStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const method = Array.isArray(params.method)
    ? params.method[0]
    : params.method || "va-bca";
  const channelCode = Array.isArray(params.channelCode)
    ? params.channelCode[0]
    : params.channelCode || "VA_BCA";
  const [selectedChannelCode, setSelectedChannelCode] = useState<string>(channelCode);
  useEffect(() => {
    setSelectedChannelCode(channelCode);
  }, [channelCode]);
  const rawTotal = Array.isArray(params.total) ? params.total[0] : params.total;
  const parsedTotal = rawTotal !== undefined ? Number(rawTotal) : NaN;
  const totalAmount = Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 0;

  const paymentContextQuery = useValidatedServerPaymentContext(consultationId);
  const serverContext = paymentContextQuery?.context;

  // Screen View Mode
  const [activeMode, setActiveMode] = useState<PaymentScreenMode>(() => {
    const statusMode = resolveStatusMode(initialStatus);
    if (statusMode) return statusMode;
    if (initialMode) return initialMode;
    const upperMethod = method.toUpperCase();
    if (upperMethod.startsWith("VA")) return "va";
    if (upperMethod.includes("QRIS")) return "qris";
    if (upperMethod.includes("SHOPEEPAY")) return "shopeepay";
    if (upperMethod.includes("DANA")) return "dana";
    return "va";
  });

  useEffect(() => {
    const statusMode = resolveStatusMode(initialStatus);
    if (statusMode) {
      setActiveMode(statusMode);
    } else if (initialMode) {
      setActiveMode(initialMode);
    }
  }, [initialMode, initialStatus]);

  const [paymentResult, setPaymentResult] = useState<PaymentResponseDto | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [serverReason, setServerReason] = useState<string | undefined>(undefined);
  const [lastInstructionMode, setLastInstructionMode] = useState<
    "va" | "qris" | "shopeepay" | "dana"
  >(() => {
    const modeVal = initialMode;
    if (
      modeVal === "va" ||
      modeVal === "qris" ||
      modeVal === "shopeepay" ||
      modeVal === "dana"
    ) {
      return modeVal;
    }
    const upperMethod = method.toUpperCase();
    if (upperMethod.includes("QRIS")) return "qris";
    if (upperMethod.includes("SHOPEEPAY")) return "shopeepay";
    if (upperMethod.includes("DANA")) return "dana";
    return "va";
  });
  const paymentInvoiceQuery = usePaymentInvoice(
    !isSimulationMode && activeMode === "invoice" ? paymentResult?.id : undefined,
  );

  const createPaymentMutation = useCreatePayment();
  const paymentCapability = getCapability("payment");
  const isMountedRef = useRef(true);
  const createInitiatedRef = useRef(false);
  const checkInFlightRef = useRef(false);

  const billingOrder = paymentContextQuery?.billingOrder;
  const isBillingOrderPaid = billingOrder?.paymentStatus === "PAID";
  const isBillingOrderExpired = Boolean(
    billingOrder?.paymentStatus === "EXPIRED" ||
      billingOrder?.paymentStatus === "FAILED" ||
      billingOrder?.paymentStatus === "CANCELLED",
  );

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const resolveInstructionModeFromPayment = useCallback(
    (
      payment: PaymentResponseDto,
      fallback: "va" | "qris" | "shopeepay" | "dana",
    ): PaymentScreenMode => {
      const expectedBillingId = payment.billingOrderId || serverContext?.billingOrderId || "";
      if (expectedBillingId && isPaymentSettled(payment, expectedBillingId)) {
        return "invoice";
      }
      const rawStatus = (payment.status || "").toUpperCase();
      const txStatus = (payment.transactionStatus || "").toUpperCase();
      if (rawStatus === "FAILED" || txStatus === "FAILURE" || txStatus === "DENY") {
        return "failed";
      }
      if (
        rawStatus === "EXPIRED" ||
        rawStatus === "CANCELLED" ||
        txStatus === "EXPIRE" ||
        txStatus === "CANCEL"
      ) {
        return "expired";
      }
      const pType = (payment.paymentType || "").toUpperCase();
      if (payment.qrCodeUrl || payment.qrString || pType.includes("QRIS")) return "qris";
      if (pType.includes("SHOPEEPAY")) return "shopeepay";
      if (pType.includes("DANA")) return "dana";
      if (payment.vaNumber || pType.includes("VA") || pType.includes("VIRTUAL")) return "va";
      return fallback;
    },
    [serverContext?.billingOrderId],
  );

  const resumeExistingPayment = useCallback(
    async (
      existingPaymentId: string,
      targetBillingOrderId: string,
      fallbackMode: "va" | "qris" | "shopeepay" | "dana",
    ): Promise<boolean> => {
      try {
        const existing = await paymentService.getPaymentStatus(
          existingPaymentId,
          targetBillingOrderId,
        );
        if (!isMountedRef.current) return true;
        setPaymentResult(existing);
        setServerReason(undefined);
        const resolved = resolveInstructionModeFromPayment(existing, fallbackMode);
        setActiveMode(resolved);
        return true;
      } catch {
        return false;
      }
    },
    [resolveInstructionModeFromPayment],
  );

  const handleCreatePayment = async (
    targetMethodType: "VIRTUAL_ACCOUNT" | "QRIS" | "E_WALLET",
    targetChannel: string,
    fallbackMode: "va" | "qris" | "shopeepay" | "dana",
  ) => {
    if (!serverContext || paymentCapability !== "live") return;
    try {
      const payment = await createPaymentMutation.mutateAsync({
        methodType: targetMethodType,
        channelCode: targetChannel,
        context: serverContext,
      });
      if (!isMountedRef.current) return;
      setPaymentResult(payment);
      if (consultationId) {
        queryClient.invalidateQueries({ queryKey: ["billingOrder", "current", consultationId] });
      }

      if (isPaymentSettled(payment, serverContext.billingOrderId)) {
        setActiveMode("invoice");
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const isConflict =
        (err instanceof ApiError && err.statusCode === 409) ||
        (typeof err?.message === "string" &&
          err.message.toLowerCase().includes("already"));
      if (isConflict && consultationId) {
        try {
          const latestOrder = await paymentService.getCurrentBillingOrder(
            consultationId,
            { forceRefresh: true },
          );
          if (latestOrder?.paymentId) {
            const resumed = await resumeExistingPayment(
              latestOrder.paymentId,
              latestOrder.id,
              fallbackMode,
            );
            if (resumed || !isMountedRef.current) return;
          }
        } catch {
          // Fall through to failed screen if recovery lookup fails
        }
      }
      setServerReason(err?.message || "Pembayaran belum dapat diproses saat ini.");
      setActiveMode("failed");
    }
  };

  useEffect(() => {
    if (
      initialStatus ||
      paymentResult ||
      createInitiatedRef.current
    ) {
      return;
    }
    if (
      activeMode === "va" ||
      activeMode === "qris" ||
      activeMode === "shopeepay" ||
      activeMode === "dana"
    ) {
      setLastInstructionMode(activeMode);
      const targetType =
        activeMode === "qris"
          ? "QRIS"
          : activeMode === "va"
            ? "VIRTUAL_ACCOUNT"
            : "E_WALLET";
      const targetChan =
        selectedChannelCode ||
        channelCode ||
        (activeMode === "qris"
          ? "QRIS_SHOPEEPAY"
          : activeMode === "shopeepay"
            ? "SHOPEEPAY"
            : activeMode === "dana"
              ? "DANA"
              : "VA_BCA");

      if (isSimulationMode) {
        createInitiatedRef.current = true;
        setPaymentResult(
          buildSimulationPaymentResult({
            billingOrderId:
              serverContext?.billingOrderId || consultationId || "SIM-ORDER-01",
            methodType: targetType,
            channelCode: targetChan,
            amount: totalAmount || 150000,
          }),
        );
        return;
      }

      if (!serverContext) {
        return;
      }
      if (isBillingOrderPaid) {
        createInitiatedRef.current = true;
        const existingPaymentId = billingOrder?.paymentId;
        if (existingPaymentId) {
          void paymentService
            .getPaymentStatus(existingPaymentId, serverContext.billingOrderId)
            .then((existing) => {
              if (isMountedRef.current) setPaymentResult(existing);
            })
            .catch(() => {});
        }
        setActiveMode("invoice");
        return;
      }
      if (isBillingOrderExpired) {
        createInitiatedRef.current = true;
        setActiveMode("expired");
        return;
      }
      createInitiatedRef.current = true;
      if (billingOrder?.paymentId) {
        void (async () => {
          const resumed = await resumeExistingPayment(
            billingOrder.paymentId!,
            serverContext.billingOrderId,
            activeMode,
          );
          if (!resumed && isMountedRef.current) {
            await handleCreatePayment(targetType, targetChan, activeMode);
          }
        })();
        return;
      }
      void handleCreatePayment(targetType, targetChan, activeMode);
    }
  }, [
    isSimulationMode,
    initialStatus,
    serverContext,
    isBillingOrderPaid,
    isBillingOrderExpired,
    billingOrder?.paymentId,
    consultationId,
    totalAmount,
    paymentResult,
    activeMode,
    channelCode,
    selectedChannelCode,
    resumeExistingPayment,
  ]);

  const handleActivateSimulation = () => {
    const targetMode = lastInstructionMode;
    const targetType =
      targetMode === "qris"
        ? "QRIS"
        : targetMode === "va"
          ? "VIRTUAL_ACCOUNT"
          : "E_WALLET";
    const targetChan =
      channelCode ||
      (targetMode === "qris"
        ? "QRIS_SHOPEEPAY"
        : targetMode === "shopeepay"
          ? "SHOPEEPAY"
          : targetMode === "dana"
            ? "DANA"
            : "VA_BCA");
    setSimulationOverride(true);
    setServerReason(undefined);
    createInitiatedRef.current = true;
    setPaymentResult(
      buildSimulationPaymentResult({
        billingOrderId:
          serverContext?.billingOrderId || consultationId || "SIM-ORDER-01",
        methodType: targetType,
        channelCode: targetChan,
        amount: totalAmount || 150000,
      }),
    );
    setActiveMode(targetMode);
  };

  const invalidatePaidState = useCallback(() => {
    if (consultationId) {
      queryClient.invalidateQueries({ queryKey: ["billingOrder", "current", consultationId] });
    }
    queryClient.invalidateQueries({ queryKey: ["consultations"] });
  }, [consultationId, queryClient]);

  const handleCheckStatus = useCallback(async (options?: { silent?: boolean }) => {
    const silent = Boolean(options?.silent);
    if (isSimulationMode) {
      setIsCheckingStatus(true);
      haptics.medium();
      setTimeout(() => {
        if (!isMountedRef.current) return;
        setIsCheckingStatus(false);
        haptics.success();
        setPaymentResult((prev) => ({
          ...(prev ||
            buildSimulationPaymentResult({
              billingOrderId:
                serverContext?.billingOrderId || consultationId || "SIM-ORDER-01",
              methodType: lastInstructionMode === "qris" ? "QRIS" : lastInstructionMode === "va" ? "VIRTUAL_ACCOUNT" : "E_WALLET",
              channelCode: channelCode || "QRIS_SHOPEEPAY",
              amount: totalAmount || 150000,
              settled: true,
            })),
          transactionStatus: "SETTLEMENT",
          status: "SUCCESS",
        }));
        setActiveMode("invoice");
      }, 600);
      return;
    }

    if (!serverContext) {
      if (!silent) {
        haptics.error();
        Alert.alert(
          "Pembayaran Belum Dibuat",
          "Instruksi pembayaran belum diterima. Silakan ulangi dari halaman checkout.",
        );
      }
      return;
    }

    if (checkInFlightRef.current) return;
    checkInFlightRef.current = true;
    if (!silent) {
      setIsCheckingStatus(true);
      haptics.medium();
    }

    try {
      const initialPaymentId = paymentResult?.id || billingOrder?.paymentId || undefined;

      // Fast path: check fresh current billing order & payment status directly first
      // so webhook-settled payments resolve immediately without waiting for slow gateway sync.
      const [latestOrderRes, latestPaymentRes] = await Promise.allSettled([
        consultationId
          ? paymentService.getCurrentBillingOrder(consultationId, { forceRefresh: true })
          : Promise.resolve(null),
        initialPaymentId
          ? paymentService.getPaymentStatus(initialPaymentId, serverContext.billingOrderId)
          : Promise.resolve(null),
      ]);

      if (!isMountedRef.current) return;

      const latestOrder =
        latestOrderRes.status === "fulfilled" ? latestOrderRes.value : null;
      const latestPayment =
        latestPaymentRes.status === "fulfilled" ? latestPaymentRes.value : null;

      if (latestPayment) {
        setPaymentResult(latestPayment);
      }

      if (
        latestOrder?.paymentStatus === "PAID" ||
        (latestPayment && isPaymentSettled(latestPayment, serverContext.billingOrderId))
      ) {
        haptics.success();
        invalidatePaidState();
        setActiveMode("invoice");
        return;
      }

      const targetPaymentId = initialPaymentId || latestOrder?.paymentId || undefined;
      if (!targetPaymentId) {
        if (latestOrder?.paymentStatus === "EXPIRED") {
          setActiveMode("expired");
        } else if (!silent) {
          haptics.error();
          setServerReason("Transaksi pembayaran belum terbentuk. Silakan ulangi atau pilih metode lain.");
          setActiveMode("failed");
        }
        return;
      }

      const updated = await paymentService.syncPaymentStatus(
        targetPaymentId,
        serverContext.billingOrderId,
      );
      if (!isMountedRef.current) return;
      setPaymentResult(updated);

      if (isPaymentSettled(updated, serverContext.billingOrderId)) {
        haptics.success();
        invalidatePaidState();
        setActiveMode("invoice");
      } else if (updated.status === "FAILED" || updated.status === "CANCELLED") {
        haptics.error();
        setServerReason("Transaksi pembayaran dibatalkan atau gagal diproses.");
        setActiveMode("failed");
      } else if (
        updated.status === "EXPIRED" ||
        updated.transactionStatus === "EXPIRE" ||
        latestOrder?.paymentStatus === "EXPIRED"
      ) {
        haptics.error();
        setActiveMode("expired");
      } else if (!silent) {
        Alert.alert(
          "Menunggu Pembayaran",
          "Pembayaran masih berstatus PENDING. Selesaikan transfer lalu periksa kembali.",
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current || silent) return;
      haptics.error();
      const message =
        err instanceof ApiError
          ? err.message
          : "Gagal memeriksa status pembayaran. Silakan coba lagi.";
      setServerReason(message);
      Alert.alert("Gagal Memeriksa Status", message);
    } finally {
      checkInFlightRef.current = false;
      if (isMountedRef.current) {
        setIsCheckingStatus(false);
      }
    }
  }, [
    billingOrder?.paymentId,
    channelCode,
    consultationId,
    invalidatePaidState,
    isSimulationMode,
    lastInstructionMode,
    paymentResult?.id,
    serverContext,
    totalAmount,
  ]);

  useEffect(() => {
    if (activeMode !== "checking" || isSimulationMode || !serverContext) {
      return;
    }
    void handleCheckStatus({ silent: true });
    const interval = setInterval(() => {
      void handleCheckStatus({ silent: true });
    }, 3500);
    return () => clearInterval(interval);
  }, [activeMode, handleCheckStatus, isSimulationMode, serverContext]);

  const handleBackToCheckout = () => {
    safeNavigateBack(router, ROUTES.PATIENT.CHECKOUT);
  };

  const handleProceedToChatRoom = () => {
    haptics.success();
    router.push({
      pathname: ROUTES.PATIENT.CHAT_ROOM,
      params: {
        consultationId: consultationId || "",
        ...(isGuest ? { guest: "true" } : {}),
        ...(isSimulationMode ? { simulation: "true" } : {}),
      },
    });
  };

  const vaNumberDisplay =
    paymentResult?.vaNumber ||
    (isSimulationMode
      ? "8277 0812 3456 7890"
      : serverReason
        ? "Instruksi VA tidak tersedia"
        : "Memuat nomor Virtual Account...");
  const rawExpiryValue = paymentResult?.expiryTime || billingOrder?.expiresAt || undefined;
  const parsedExpiry = rawExpiryValue ? new Date(rawExpiryValue) : null;
  const hasValidExpiry = Boolean(parsedExpiry && !Number.isNaN(parsedExpiry.getTime()));
  const deadlineDisplay =
    hasValidExpiry && parsedExpiry
      ? parsedExpiry.toLocaleString("id-ID", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "24 jam dari pemesanan";
  const remainingCountdownSeconds =
    hasValidExpiry && parsedExpiry
      ? Math.max(0, Math.floor((parsedExpiry.getTime() - Date.now()) / 1000))
      : 900;
  const isInstructionReady = isSimulationMode || Boolean(paymentResult);
  const handleCountdownExpire = () => {
    if (!isSimulationMode && !isBillingOrderPaid) {
      void handleCheckStatus({ silent: true });
    }
  };
  const handlePaidAction = () => {
    setActiveMode("checking");
    if (isSimulationMode) {
      void handleCheckStatus();
    }
  };
  const handleOpenEwalletApp = async (walletLabel: string) => {
    haptics.medium();
    if (isSimulationMode) {
      setActiveMode("checking");
      void handleCheckStatus();
      return;
    }
    const checkoutUrl = paymentResult?.paymentUrl?.trim();
    if (!checkoutUrl) {
      haptics.error();
      Alert.alert(
        "Tautan Belum Siap",
        `Tautan pembayaran ${walletLabel} belum tersedia. Tunggu sebentar atau tekan Saya Sudah Bayar setelah membayar.`,
      );
      return;
    }
    try {
      await Linking.openURL(checkoutUrl);
      setActiveMode("checking");
    } catch {
      haptics.error();
      Alert.alert(
        `Gagal Membuka ${walletLabel}`,
        `Pastikan aplikasi ${walletLabel} terpasang di perangkatmu atau pilih metode pembayaran lain.`,
      );
    }
  };

  const lockedOrderChannel =
    billingOrder?.paymentId && !isBillingOrderExpired
      ? extractBillingGatewayChannelCode(billingOrder.gatewayChannel)
      : undefined;

  const channelDisplay = resolvePaymentChannelDisplay(
    lockedOrderChannel || selectedChannelCode || channelCode || paymentResult?.paymentType || method,
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Screen 34: Virtual Account Instruction */}
      {activeMode === "va" && (
        <PaymentInstructionVA
          bankName={channelDisplay.bankLabel}
          vaNumber={vaNumberDisplay}
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          initialSeconds={remainingCountdownSeconds}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onPaid={handlePaidAction}
          onChangeMethod={handleBackToCheckout}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 35: QRIS Instruction */}
      {activeMode === "qris" && (
        <PaymentInstructionQRIS
          amount={paymentResult?.grossAmount ?? totalAmount}
          qrCodeUrl={paymentResult?.qrCodeUrl}
          qrString={paymentResult?.qrString}
          deadlineText={deadlineDisplay}
          initialSeconds={remainingCountdownSeconds}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onPaid={handlePaidAction}
          onChangeMethod={handleBackToCheckout}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 36: E-wallet Selection */}
      {activeMode === "ewallet-select" && (
        <PaymentEwalletSelect
          total={totalAmount}
          initialWallet="shopeepay"
          onProceed={(wallet: string) => {
            if (!isSimulationMode && billingOrder?.paymentId && !isBillingOrderExpired) {
              handleBackToCheckout();
              return;
            }
            createInitiatedRef.current = false;
            setPaymentResult(null);
            if (wallet === "shopeepay") {
              setSelectedChannelCode("SHOPEEPAY");
              setActiveMode("shopeepay");
            } else if (wallet === "dana") {
              setSelectedChannelCode("DANA");
              setActiveMode("dana");
            }
          }}
          onBack={handleBackToCheckout}
          onSelectQRIS={() => {
            if (!isSimulationMode && billingOrder?.paymentId && !isBillingOrderExpired) {
              handleBackToCheckout();
              return;
            }
            createInitiatedRef.current = false;
            setPaymentResult(null);
            setSelectedChannelCode("QRIS_SHOPEEPAY");
            setActiveMode("qris");
          }}
        />
      )}

      {/* Screen 37: Bayar ShopeePay */}
      {activeMode === "shopeepay" && (
        <PaymentInstructionEwallet
          walletName="ShopeePay"
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          initialSeconds={remainingCountdownSeconds}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onOpenApp={() => {
            void handleOpenEwalletApp("ShopeePay");
          }}
          onChangeWallet={() => {
            if (!isSimulationMode && billingOrder?.paymentId && !isBillingOrderExpired) {
              handleBackToCheckout();
              return;
            }
            createInitiatedRef.current = false;
            setPaymentResult(null);
            setActiveMode("ewallet-select");
          }}
          onPaid={handlePaidAction}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 38: Bayar DANA */}
      {activeMode === "dana" && (
        <PaymentInstructionEwallet
          walletName="DANA"
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          initialSeconds={remainingCountdownSeconds}
          onExpire={handleCountdownExpire}
          isReady={isInstructionReady}
          onOpenApp={() => {
            void handleOpenEwalletApp("DANA");
          }}
          onChangeWallet={() => {
            if (!isSimulationMode && billingOrder?.paymentId && !isBillingOrderExpired) {
              handleBackToCheckout();
              return;
            }
            createInitiatedRef.current = false;
            setPaymentResult(null);
            setActiveMode("ewallet-select");
          }}
          onPaid={handlePaidAction}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 39: Status Pembayaran (Sedang memeriksa pembayaranmu) */}
      {activeMode === "checking" && (
        <PaymentStatusChecking
          onBack={() => {
            if (isBillingOrderPaid) {
              safeNavigateBack(router, ROUTES.PATIENT.HISTORY);
            } else {
              setActiveMode(lastInstructionMode);
            }
          }}
          onCheckStatus={handleCheckStatus}
          onViewInvoice={() => {
            if (isSimulationMode || (paymentResult && serverContext && isPaymentSettled(paymentResult, serverContext.billingOrderId))) {
              setActiveMode("invoice");
            } else {
              void handleCheckStatus();
            }
          }}
          isChecking={isCheckingStatus}
        />
      )}

      {/* Screen 40: Invoice */}
      {activeMode === "invoice" && (
        <PaymentInvoiceView
          invoiceNumber={
            paymentInvoiceQuery.data?.invoiceNumber || paymentResult?.id || "-"
          }
          dateText={(() => {
            const rawDate =
              paymentInvoiceQuery.data?.paidAt ||
              paymentInvoiceQuery.data?.issuedAt ||
              paymentResult?.createdAt;
            const parsed = rawDate ? new Date(rawDate) : null;
            return parsed && !Number.isNaN(parsed.getTime())
              ? parsed.toLocaleString("id-ID")
              : "Hari ini";
          })()}
          doctorName={doctorName}
          paymentMethodName={
            paymentInvoiceQuery.data?.paymentMethod?.label ||
            channelDisplay.methodLabel
          }
          status={
            paymentInvoiceQuery.data?.status ||
            paymentResult?.transactionStatus ||
            "SETTLEMENT"
          }
          serviceFee={
            paymentInvoiceQuery.data?.breakdown?.grossAmount ??
            paymentContextQuery?.billingOrder?.grossAmount ??
            totalAmount
          }
          discount={
            paymentInvoiceQuery.data?.breakdown?.discountAmount ??
            paymentContextQuery?.billingOrder?.discountAmount ??
            0
          }
          adminFee={(() => {
            if (typeof paymentInvoiceQuery.data?.breakdown?.feeAmount === "number") {
              return paymentInvoiceQuery.data.breakdown.feeAmount;
            }
            const base = paymentContextQuery?.billingOrder?.grossAmount ?? totalAmount;
            const disc = paymentContextQuery?.billingOrder?.discountAmount ?? 0;
            const gross = paymentResult?.grossAmount ?? totalAmount;
            return Math.max(0, gross - (base - disc));
          })()}
          total={
            paymentInvoiceQuery.data?.breakdown?.totalAmount ??
            paymentResult?.grossAmount ??
            totalAmount
          }
          onBack={() => safeNavigateBack(router, ROUTES.PATIENT.HISTORY)}
          onProceedToChat={handleProceedToChatRoom}
        />
      )}

      {/* Screen 41: Pembayaran Tidak Berhasil */}
      {activeMode === "failed" && (
        <PaymentFailedView
          methodName={
            lastInstructionMode === "va"
              ? "Bank VA"
              : lastInstructionMode === "qris"
                ? "QRIS"
                : "E-wallet"
          }
          serverReason={serverReason}
          onSelectOtherMethod={handleBackToCheckout}
          onCheckStatus={handleCheckStatus}
          onSimulatePayment={
            isGuest ? handleActivateSimulation : undefined
          }
        />
      )}

      {/* Screen 42: Pembayaran Kedaluwarsa */}
      {activeMode === "expired" && (
        <PaymentExpiredView
          onBackToCheckout={handleBackToCheckout}
          onCreateNewPayment={() => {
            if (consultationId) {
              router.replace({
                pathname: ROUTES.PATIENT.CHECKOUT,
                params: {
                  consultationId,
                  doctorName,
                  ...(isGuest ? { guest: "true" } : {}),
                  ...(isSimulationMode ? { simulation: "true" } : {}),
                },
              } as never);
            } else {
              handleBackToCheckout();
            }
          }}
          onCheckStatus={handleCheckStatus}
        />
      )}
    </SafeAreaView>
  );
}
