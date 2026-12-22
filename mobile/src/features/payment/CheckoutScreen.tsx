import { useCallback } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";
import { HoldCountdown, useHoldClock } from "@/features/follow-up/HoldCountdown";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowLeft, Lock } from "lucide-react-native";
import {
  Box,
  Text,
  Heading,
  Badge,
  BadgeText,
  VStack,
  HStack,
  Pressable,
  Button,
  ButtonSpinner,
  ButtonText,
  ScrollView,
} from "@/components/ui";
import { PaymentOrderSummaryCard, PaymentPromoCodeInput, PaymentMethodSelector } from "@/components/patient/payment";
import {
  exitToSafePatientRoute,
  safeNavigateBack,
  useOptionalNavigationRoutes,
} from "@/utils/navigation";
import { ROUTES } from "@/constants";
import { EmptyState, ErrorState, LoadingState } from "@/components/common";
import { useCheckout } from "./useCheckout";

export default function CheckoutScreen() {
  const {
    router,
    isFollowUp,
    hasBookedSlot,
    product,
    needsProduct,
    serverContext,
    followUpOrderChanged,
    holdDeadline,
    followUpOrderStatus,
    isContextLoading,
    isContextFetching,
    isContextError,
    refetchContext,
    appliedPromo,
    setSelectedMethod,
    isCreatingOrder,
    orderError,
    lockedActiveChannel,
    baseQuote,
    basePrice,
    paymentMethodsQuery,
    resolvedMethodGroups,
    doctorName,
    doctorRole,
    doctorAvatar,
    paymentEnabled,
    paymentUnavailable,
    resolvedMethodItem,
    channelQuote,
    quote,
    effectiveDiscount,
    adminFee,
    totalAmount,
    priceReady,
    priceFailed,
    handleApplyPromo,
    handleRemovePromo,
    handlePay,
  } = useCheckout();

  const seconds = useHoldClock(isFollowUp ? holdDeadline : Infinity);
  const navigationRoutes = useOptionalNavigationRoutes();
  const openSchedule = useCallback(() => {
    exitToSafePatientRoute(
      router,
      navigationRoutes,
      { pathname: ROUTES.PATIENT.HISTORY, params: { step: "upcoming" } },
      { rootAnchor: ROUTES.PATIENT.DASHBOARD },
    );
  }, [navigationRoutes, router]);
  useFocusEffect(useCallback(() => {
    if (!isFollowUp) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      openSchedule();
      return true;
    });
    return () => subscription.remove();
  }, [isFollowUp, openSchedule]));

  if (followUpOrderChanged) {
    return (
      <EmptyState
        fullScreen
        onBack={openSchedule}
        label="Tagihan sudah berubah"
        description="Buka jadwal terbaru untuk melihat tagihan yang berlaku."
        actionLabel="Lihat jadwal"
        onAction={openSchedule}
      />
    );
  }

  if (
    isFollowUp &&
    !isContextLoading &&
    !isContextFetching &&
    !isContextError &&
    ((!serverContext && !hasBookedSlot) || (!Number.isFinite(holdDeadline) && followUpOrderStatus === "PENDING"))
  ) {
    return (
      <ErrorState
        fullScreen
        onBack={openSchedule}
        errorLabel="Tagihan sesi lanjutan belum tersedia"
        description="Tagihan pemesanan slot tidak ditemukan atau belum siap. Muat ulang atau kembali ke jadwal Anda."
        onRetry={refetchContext}
      />
    );
  }

  const failed = followUpOrderStatus === "FAILED" || followUpOrderStatus === "CANCELLED";
  const expired = followUpOrderStatus === "EXPIRED" || (Number.isFinite(holdDeadline) && seconds === 0);
  if (isFollowUp && followUpOrderStatus !== "PAID" && (failed || expired)) {
    return (
      <EmptyState
        fullScreen
        onBack={openSchedule}
        label={expired ? "Waktu pembayaran habis" : "Pembayaran tidak berhasil"}
        description={expired
          ? "Slot ini sudah tidak ditahan. Periksa jadwal untuk melihat pilihan yang tersedia."
          : "Tagihan ini tidak bisa dibayar ulang. Periksa jadwal untuk melihat status slot."}
        actionLabel="Lihat jadwal"
        onAction={openSchedule}
      />
    );
  }

  const goBack = isFollowUp ? openSchedule : () => safeNavigateBack(router, ROUTES.PATIENT.DASHBOARD);
  if (!serverContext && (isContextLoading || isContextFetching)) {
    return <LoadingState fullScreen onBack={goBack} label="Menyiapkan rincian pembayaran" />;
  }
  if (!serverContext && isContextError) {
    return <ErrorState fullScreen onBack={goBack} errorLabel="Pembayaran belum dapat dimuat"
      onRetry={refetchContext} />;
  }
  if (needsProduct && product.isError) {
    return <ErrorState fullScreen onBack={goBack} errorLabel="Perpanjangan belum tersedia"
      description="Pilihan durasi untuk paket ini belum dapat dipastikan. Kembali ke sesi atau coba lagi."
      onRetry={() => product.refetch()} />;
  }
  if (paymentUnavailable) {
    return <EmptyState fullScreen onBack={goBack} label="Pembayaran belum tersedia"
      description="Buka sesi Anda untuk memeriksa tagihan."
      actionLabel="Buka daftar sesi" onAction={() => router.replace(ROUTES.PATIENT.HISTORY)} />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      {/* Header (Wireframe Screen 33) */}
      <Box className="bg-card px-5 py-3.5 border-b border-border flex-row items-center justify-between">
        <HStack space="md" className="items-center">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={goBack}
            className="p-1 -ml-1"
          >
            <ArrowLeft size={22} color="#262130" />
          </Pressable>
          <Heading level={1} size="md" bold className="text-foreground text-lg">
            Pembayaran
          </Heading>
        </HStack>
        <Badge
          variant="outline"
          className="bg-muted px-3 py-1 rounded-full flex-row items-center border border-border"
        >
          <Lock size={14} color="#4A3B6B" style={{ marginRight: 4 }} />
          <BadgeText className="text-sm font-bold text-foreground">
            Aman
          </BadgeText>
        </Badge>
      </Box>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <VStack space="lg" className="w-full max-w-[640px] md:max-w-[720px] self-center">
          {/* Section Ringkasan Konsultasi (Wireframe Screen 33) */}
          {isFollowUp && Number.isFinite(holdDeadline) && <HoldCountdown seconds={seconds} />}
          {baseQuote.data?.priceSource === "PACKAGE" && (
            <Text bold>Paket {baseQuote.data.pricingProduct?.name} · Rp {baseQuote.data.baseAmount.toLocaleString("id-ID")}</Text>
          )}
          {priceReady && totalAmount != null && basePrice != null ? <PaymentOrderSummaryCard
            doctorName={doctorName}
            doctorRole={doctorRole}
            doctorAvatar={doctorAvatar}
            serviceFee={quote?.baseAmount ?? basePrice}
            discount={effectiveDiscount}
            adminFee={adminFee ?? Math.max(0, totalAmount - (quote?.netAmount ?? basePrice - effectiveDiscount))}
            total={totalAmount}
          /> : priceFailed ? (
            <Button variant="outline" onPress={() => {
              if (baseQuote.data || baseQuote.isError) void baseQuote.refetch();
              if (!baseQuote.isError && resolvedMethodItem?.available) void channelQuote.refetch();
            }}>
              <ButtonText>Muat ulang biaya</ButtonText>
            </Button>
          ) : <Text>{!resolvedMethodItem && !lockedActiveChannel && basePrice != null
            ? "Pilih metode pembayaran untuk melihat total biaya."
            : "Rincian biaya belum tersedia."}</Text>}

          {/* Section Kode Promo (Wireframe Screen 33) */}
          {!isFollowUp && <PaymentPromoCodeInput
            appliedCode={appliedPromo}
            discountAmount={effectiveDiscount}
            onApplyPromo={handleApplyPromo}
            onRemovePromo={handleRemovePromo}
          />}

          {!lockedActiveChannel && (paymentMethodsQuery.isError ||
            (paymentMethodsQuery.isSuccess && !resolvedMethodGroups?.some(group =>
              group.methods.some(method => method.available)))) ? (
            <ErrorState
              errorLabel="Metode pembayaran belum tersedia"
              description="Coba muat kembali pilihan pembayaran untuk tagihan ini."
              onRetry={() => paymentMethodsQuery.refetch()}
            />
          ) : (
            <PaymentMethodSelector
              groups={resolvedMethodGroups}
              selectedKey={resolvedMethodItem?.key}
              onSelectMethod={setSelectedMethod}
              paymentEnabled={paymentEnabled}
              lockedChannelKey={lockedActiveChannel}
              isLoading={paymentMethodsQuery.isLoading}
            />
          )}

          {/* Server Context Notifications if any */}
          {isContextLoading || isContextFetching ? (
            <LoadingState label="Menyiapkan rincian pembayaran" />
          ) : isContextError ? (
            <ErrorState
              errorLabel="Pembayaran belum dapat dimuat"
              description="Terjadi kendala saat menyiapkan rincian tagihan."
              onRetry={refetchContext}
            />
          ) : null}
        </VStack>
      </ScrollView>

      {/* Sticky Bottom Bar (Wireframe Screen 33) */}
      <Box className="absolute bottom-0 left-0 right-0 bg-card border-t border-border p-4 gap-2">
        <HStack className="justify-between items-center mb-1 w-full max-w-[640px] md:max-w-[720px] self-center">
          <Text size="sm" className="text-muted-foreground font-medium">
            Total bayar
          </Text>
          <Text size="lg" bold className="text-foreground text-xl">
            {baseQuote.data?.priceSource === "PACKAGE" && (
            <Text bold>Paket {baseQuote.data.pricingProduct?.name} · Rp {baseQuote.data.baseAmount.toLocaleString("id-ID")}</Text>
          )}
          {priceReady && totalAmount != null ? "Rp " + totalAmount.toLocaleString("id-ID") : "—"}
          </Text>
        </HStack>

        {orderError && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-sm text-destructive">
            {orderError}
          </Text>
        )}
        <Button
          size="lg"
          isDisabled={isCreatingOrder || !paymentEnabled || !priceReady || (!lockedActiveChannel && !resolvedMethodItem?.available)}
          onPress={() => {
            void handlePay();
          }}
          className="w-full h-[52px] bg-primary rounded-xl flex-row items-center justify-center active:opacity-90 max-w-[640px] md:max-w-[720px] self-center"
        >
          {isCreatingOrder ? (
            <ButtonSpinner color="#FFFFFF" />
          ) : (
            <ButtonText className="text-primary-foreground font-bold text-sm">
              Bayar
            </ButtonText>
          )}
        </Button>
      </Box>
    </SafeAreaView>
  );
}
