import React, { useEffect, useRef, useState } from "react";
import { Alert, Linking } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Button,
  ButtonText,
  Heading,
  Text,
  VStack,
} from "@/components/ui";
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
import { paymentService, isPaymentSettled } from "@/api/payment.service";
import { buildSimulationPaymentResult } from "@/utils/payment-simulation";
import { getTrustedDuitkuCheckoutUrl } from "@/utils/payment-url";
import {
  isPaymentSimulationEnabled,
  resolvePaymentRouteMode,
  type PaymentScreenMode,
} from "@/utils/payment-route";
import {
  useCreatePayment,
  usePaymentInvoice,
  useValidatedServerPaymentContext,
} from "@/hooks/useApiQueries";
import { PaymentResponseDto } from "@/types/api";

export default function PaymentRegularScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    doctorName?: string;
    consultationId?: string;
    method?: string;
    mode?: string;
    status?: string;
    paymentId?: string;
    guest?: string;
    simulation?: string;
    channelCode?: string;
    total?: string;
  }>();

  const isGuest = params.guest === "true";
  const isProductionGuest = isGuest && !__DEV__;
  const [simulationOverride, setSimulationOverride] = useState(
    params.simulation === "true",
  );
  const isSimulationMode = isPaymentSimulationEnabled(
    Boolean(__DEV__),
    isGuest || simulationOverride,
  );
  const doctorName = Array.isArray(params.doctorName)
    ? params.doctorName[0]
    : params.doctorName || "Psikolog Klinis";
  const consultationId = Array.isArray(params.consultationId)
    ? params.consultationId[0]
    : params.consultationId;
  const initialMode = (
    Array.isArray(params.mode) ? params.mode[0] : params.mode
  );
  const initialStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const routePaymentId = Array.isArray(params.paymentId)
    ? params.paymentId[0]?.trim()
    : params.paymentId?.trim();
  const routeMode = resolvePaymentRouteMode(initialStatus, initialMode);
  const invoiceReturnRequested =
    initialStatus === "success" || initialMode === "invoice";
  const method = Array.isArray(params.method)
    ? params.method[0]
    : params.method || "va-bca";
  const channelCode = Array.isArray(params.channelCode)
    ? params.channelCode[0]
    : params.channelCode || "VA_BCA";
  const rawTotal = Array.isArray(params.total) ? params.total[0] : params.total;
  const parsedTotal = rawTotal !== undefined ? Number(rawTotal) : NaN;
  const totalAmount = Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 0;

  const paymentContextQuery = useValidatedServerPaymentContext(
    isProductionGuest || isSimulationMode ? undefined : consultationId,
  );
  const serverContext = paymentContextQuery?.context;

  // Screen View Mode
  const [activeMode, setActiveMode] = useState<PaymentScreenMode>(() => {
    if (routeMode) return routeMode;
    const upperMethod = method.toUpperCase();
    if (upperMethod.startsWith("VA")) return "va";
    if (upperMethod.includes("QRIS")) return "qris";
    if (upperMethod.includes("SHOPEEPAY")) return "shopeepay";
    if (upperMethod.includes("DANA")) return "dana";
    return "va";
  });

  useEffect(() => {
    if (routeMode) setActiveMode(routeMode);
  }, [routeMode]);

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
  const invoicePaymentId = !isSimulationMode && !isProductionGuest
    ? activeMode === "invoice"
      ? paymentResult?.id || routePaymentId
      : invoiceReturnRequested
        ? routePaymentId
        : undefined
    : undefined;
  const paymentInvoiceQuery = usePaymentInvoice(invoicePaymentId);
  const hasSettledPayment = Boolean(
    paymentResult &&
      serverContext &&
      isPaymentSettled(paymentResult, serverContext.billingOrderId),
  );
  const hasSettledInvoice = Boolean(
    paymentInvoiceQuery.data?.status === "SUCCESS" &&
      paymentInvoiceQuery.data.paymentId === (paymentResult?.id || routePaymentId),
  );
  const canProceedAfterPayment =
    isSimulationMode ||
    hasSettledPayment ||
    (!paymentResult && hasSettledInvoice);

  useEffect(() => {
    if (!invoiceReturnRequested || !routePaymentId) return;
    const invoice = paymentInvoiceQuery.data;
    if (!invoice) return;
    if (invoice.paymentId === routePaymentId && invoice.status === "SUCCESS") {
      setActiveMode("invoice");
    }
  }, [invoiceReturnRequested, routePaymentId, paymentInvoiceQuery.data]);

  const createPaymentMutation = useCreatePayment();
  const paymentCapability = getCapability("payment");
  const isMountedRef = useRef(true);
  const createInitiatedRef = useRef(false);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleCreatePayment = async (targetMethodType: "VIRTUAL_ACCOUNT" | "QRIS" | "E_WALLET", targetChannel: string) => {
    if (!serverContext || paymentCapability !== "live") return;
    try {
      const payment = await createPaymentMutation.mutateAsync({
        methodType: targetMethodType,
        channelCode: targetChannel,
        context: serverContext,
      });
      if (!isMountedRef.current) return;
      setPaymentResult(payment);

      if (isPaymentSettled(payment, serverContext.billingOrderId)) {
        setActiveMode("invoice");
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setServerReason(err?.message || "Koneksi gateway terputus");
      setActiveMode("failed");
    }
  };

  useEffect(() => {
    if (
      isProductionGuest ||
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
      createInitiatedRef.current = true;
      void handleCreatePayment(targetType, targetChan);
    }
  }, [
    isSimulationMode,
    isProductionGuest,
    initialStatus,
    serverContext,
    consultationId,
    totalAmount,
    paymentResult,
    activeMode,
    channelCode,
  ]);

  const handleActivateSimulation = () => {
    if (!__DEV__) return;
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

  const handleCheckStatus = async () => {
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

    const paymentId = paymentResult?.id || routePaymentId;
    if (!paymentId || !serverContext) {
      haptics.error();
      Alert.alert(
        "Pembayaran Belum Dibuat",
        "Instruksi pembayaran belum diterima dari server. Silakan ulangi dari halaman checkout.",
      );
      return;
    }

    setIsCheckingStatus(true);
    haptics.medium();
    try {
      const updated = await paymentService.syncPaymentStatus(
        paymentId,
        serverContext.billingOrderId,
      );
      if (!isMountedRef.current) return;
      setPaymentResult(updated);

      if (isPaymentSettled(updated, serverContext.billingOrderId)) {
        haptics.success();
        setActiveMode("invoice");
      } else if (updated.status === "FAILED" || updated.status === "CANCELLED") {
        haptics.error();
        setServerReason("Transaksi pembayaran dibatalkan atau gagal diproses.");
        setActiveMode("failed");
      } else if (updated.status === "EXPIRED") {
        haptics.error();
        setActiveMode("expired");
      } else {
        Alert.alert(
          "Menunggu Pembayaran",
          "Pembayaran masih berstatus PENDING. Selesaikan transfer lalu periksa kembali.",
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      haptics.error();
      const message =
        err instanceof ApiError
          ? err.message
          : "Gagal memeriksa status pembayaran ke server.";
      setServerReason(message);
      Alert.alert("Gagal Memeriksa Status", message);
    } finally {
      if (isMountedRef.current) {
        setIsCheckingStatus(false);
      }
    }
  };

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

  const handleOpenProviderPayment = async () => {
    const checkoutUrl = getTrustedDuitkuCheckoutUrl(paymentResult?.paymentUrl);
    if (!checkoutUrl) {
      Alert.alert(
        "Tautan Pembayaran Tidak Tersedia",
        "Tautan pembayaran aman belum tersedia. Periksa status pembayaran atau coba lagi.",
      );
      return;
    }

    try {
      await Linking.openURL(checkoutUrl);
      setActiveMode("checking");
    } catch {
      Alert.alert(
        "Tidak Dapat Membuka Pembayaran",
        "Coba periksa status pembayaran kembali atau gunakan metode pembayaran lain.",
      );
    }
  };

  const vaNumberDisplay =
    paymentResult?.vaNumber ||
    (isSimulationMode
      ? "8277 0812 3456 7890"
      : serverReason
        ? "Instruksi VA tidak tersedia"
        : "Memuat nomor Virtual Account...");
  const parsedExpiry = paymentResult?.expiryTime ? new Date(paymentResult.expiryTime) : null;
  const deadlineDisplay =
    parsedExpiry && !Number.isNaN(parsedExpiry.getTime())
      ? parsedExpiry.toLocaleString("id-ID", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "24 jam dari pemesanan";

  if (isProductionGuest) {
    return (
      <SafeAreaView className="flex-1 bg-background">
        <VStack space="md" className="flex-1 justify-center px-6">
          <Heading size="xl" bold className="text-foreground text-center">
            Masuk untuk melanjutkan pembayaran
          </Heading>
          <Text size="md" className="text-muted-foreground text-center">
            Pembayaran hanya dapat dimulai dari sesi konsultasi yang terkonfirmasi pada akun pasien.
          </Text>
          <Button
            onPress={() => {
              haptics.light();
              router.replace(ROUTES.AUTH.LOGIN as never);
            }}
            className="h-12 rounded-xl bg-foreground"
          >
            <ButtonText className="text-background font-semibold">
              Masuk ke akun pasien
            </ButtonText>
          </Button>
        </VStack>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Screen 34: Virtual Account Instruction */}
      {activeMode === "va" && (
        <PaymentInstructionVA
          bankName={method.includes("mandiri") ? "BANK MANDIRI" : "BANK BCA"}
          vaNumber={vaNumberDisplay}
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          onPaid={() => setActiveMode("checking")}
          onChangeMethod={handleBackToCheckout}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 35: QRIS Instruction */}
      {activeMode === "qris" && (
        <PaymentInstructionQRIS
          amount={paymentResult?.grossAmount ?? totalAmount}
          qrCodeUrl={paymentResult?.qrCodeUrl}
          deadlineText={deadlineDisplay}
          onPaid={() => setActiveMode("checking")}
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
            createInitiatedRef.current = false;
            setPaymentResult(null);
            if (wallet === "shopeepay") setActiveMode("shopeepay");
            else if (wallet === "dana") setActiveMode("dana");
          }}
          onBack={handleBackToCheckout}
          onSelectQRIS={() => {
            createInitiatedRef.current = false;
            setPaymentResult(null);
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
          onOpenApp={() => {
            haptics.medium();
            void handleOpenProviderPayment();
          }}
          onChangeWallet={() => {
            createInitiatedRef.current = false;
            setPaymentResult(null);
            setActiveMode("ewallet-select");
          }}
          onPaid={() => setActiveMode("checking")}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 38: Bayar DANA */}
      {activeMode === "dana" && (
        <PaymentInstructionEwallet
          walletName="DANA"
          amount={paymentResult?.grossAmount ?? totalAmount}
          deadlineText={deadlineDisplay}
          onOpenApp={() => {
            haptics.medium();
            void handleOpenProviderPayment();
          }}
          onChangeWallet={() => {
            createInitiatedRef.current = false;
            setPaymentResult(null);
            setActiveMode("ewallet-select");
          }}
          onPaid={() => setActiveMode("checking")}
          onBack={handleBackToCheckout}
        />
      )}

      {/* Screen 39: Status Pembayaran (Sedang memeriksa pembayaranmu) */}
      {activeMode === "checking" && (
        <PaymentStatusChecking
          onCheckStatus={handleCheckStatus}
          onViewInvoice={() => {
            if (canProceedAfterPayment) {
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
            const paidAt = paymentInvoiceQuery.data?.paidAt;
            const rawDate =
              (typeof paidAt === "string" ? paidAt : undefined) ||
              paymentInvoiceQuery.data?.issuedAt ||
              paymentResult?.createdAt;
            const parsed = rawDate ? new Date(rawDate) : null;
            return parsed && !Number.isNaN(parsed.getTime())
              ? parsed.toLocaleString("id-ID")
              : "Hari ini";
          })()}
          doctorName={doctorName}
          paymentMethodName={
            paymentInvoiceQuery.data?.paymentMethod?.channel ||
            paymentInvoiceQuery.data?.paymentMethod?.methodType ||
            (() => {
              const code = (channelCode || method || "").toUpperCase();
              if (code.includes("QRIS_SHOPEEPAY")) return "QRIS ShopeePay";
              if (code.includes("QRIS_NUSAPAY")) return "QRIS Nusapay";
              if (code.includes("QRIS_NOBU")) return "QRIS Nobu";
              if (code.includes("QRIS")) return "QRIS (Semua Pembayaran)";
              if (code.includes("MANDIRI")) return "Mandiri Virtual Account";
              if (code.includes("SHOPEE")) return "ShopeePay";
              if (code.includes("DANA")) return "DANA";
              if (code.includes("OVO")) return "OVO";
              return "BCA Virtual Account";
            })()
          }
          status={
            paymentResult?.transactionStatus ||
            paymentInvoiceQuery.data?.status ||
            "PENDING"
          }
          serviceFee={
            paymentInvoiceQuery.data?.breakdown?.subtotal ??
            paymentContextQuery?.billingOrder?.grossAmount ??
            totalAmount
          }
          discount={
            paymentInvoiceQuery.data?.breakdown?.discountAmount ??
            paymentContextQuery?.billingOrder?.discountAmount ??
            0
          }
          adminFee={(() => {
            if (paymentInvoiceQuery.data?.breakdown) {
              return (
                paymentInvoiceQuery.data.breakdown.serviceFee +
                paymentInvoiceQuery.data.breakdown.otherFee
              );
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
          onBack={() => setActiveMode("checking")}
          onProceedToChat={canProceedAfterPayment ? handleProceedToChatRoom : undefined}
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
            Boolean(__DEV__) ? handleActivateSimulation : undefined
          }
        />
      )}

      {/* Screen 42: Pembayaran Kedaluwarsa */}
      {activeMode === "expired" && (
        <PaymentExpiredView
          onBackToCheckout={handleBackToCheckout}
          onCheckStatus={handleCheckStatus}
        />
      )}
    </SafeAreaView>
  );
}
