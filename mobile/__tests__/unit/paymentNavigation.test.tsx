import React from "react";
import { BackHandler } from "react-native";
import { render, renderHook, act } from "@testing-library/react-native";
import { ROUTES } from "@/constants/routes";

let mockParams: Record<string, string | undefined> = {};
const mockRouterObj = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn(() => true),
  dismissTo: jest.fn(),
  dismissAll: jest.fn(),
  setParams: jest.fn(),
};

jest.mock("expo-router", () => ({
  useRouter: () => mockRouterObj,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require("react");
    React.useEffect(() => cb(), [cb]);
  },
}));

let mockNavRoutes: Array<{ name: string }> = [
  { name: "patient/dashboard" },
  { name: "patient/triage" },
  { name: "patient/matching" },
  { name: "patient/checkout" },
  { name: "patient/payment-regular" },
  { name: "patient/chat-room" },
];

jest.mock("@react-navigation/native", () => {
  const React = require("react");
  const NavigationContext = React.createContext({
    getState: () => ({ routes: mockNavRoutes }),
  });
  return {
    useIsFocused: () => true,
    NavigationContext,
    useNavigation: () => ({
      getState: () => ({ routes: mockNavRoutes }),
    }),
  };
});

// Capture hardwareBackPress callbacks reliably
const backCallbacks: Array<() => boolean | null | undefined> = [];
jest.spyOn(BackHandler, "addEventListener").mockImplementation((_evt, cb) => {
  backCallbacks.push(cb);
  return {
    remove: () => {
      const idx = backCallbacks.indexOf(cb);
      if (idx >= 0) backCallbacks.splice(idx, 1);
    },
  };
});

// Shared API & state mocks for hooks
let mockPaymentContext: any = {};
let mockCheckoutOrderResult: any = {};
let mockConsultData: any = {};
let mockActiveContext: any = {};

jest.mock("@/hooks/useApiQueries", () => ({
  useValidatedServerPaymentContext: () => mockPaymentContext,
  usePractitioner: () => ({ data: { fullName: "Laras Utami", title: "Psikolog Klinis" } }),
  usePaymentMethods: () => ({ data: { groups: [] }, isLoading: false, isError: false }),
  usePaymentInvoice: () => ({
    data: {
      invoiceNumber: "INV-001",
      issuedAt: "2026-12-16T00:00:00Z",
      paidAt: "2026-12-16T00:05:00Z",
      paymentMethod: { channel: "BC" },
      status: "SUCCESS",
      breakdown: { subtotal: 150000, discountAmount: 0, serviceFee: 0, otherFee: 0, totalAmount: 150000 },
    },
  }),
  useCreateBillingOrder: () => ({ mutateAsync: jest.fn() }),
  useTriggerBillingPayment: () => ({ mutateAsync: jest.fn() }),
  useSyncBillingOrderStatus: () => ({ mutateAsync: jest.fn() }),
  useBillingOrderDetail: () => ({ data: undefined, refetch: jest.fn() }),
  useActiveConsultation: () => ({
    data: mockConsultData,
    context: mockActiveContext,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useConsultationLifecycle: () => ({ pending: false }),
  useRoomMessages: () => ({ data: [], isLoading: false, refetch: jest.fn() }),
  useRoomRealtimeSync: () => {},
  useSendRoomMessage: () => ({ isPending: false, mutateAsync: jest.fn() }),
  useConsultationAssessments: () => ({ data: [], refetch: jest.fn() }),
  usePsychometricForm: () => ({ data: undefined }),
  useAnswerConsultationAssessment: () => ({ isPending: false, mutateAsync: jest.fn() }),
}));

jest.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn() }),
  useQueryClient: () => ({
    invalidateQueries: jest.fn(),
    cancelQueries: jest.fn(async () => {}),
    setQueryData: jest.fn(),
  }),
}));

const mockSetOrderError = jest.fn();
const mockSetAppliedPromo = jest.fn();
const mockSetPromoDiscount = jest.fn();

jest.mock("@/features/payment/useCheckoutQuote", () => ({
  useCheckoutQuote: () => ({
    router: mockRouterObj,
    consultationId: "cons-1",
    paymentContextQuery: mockPaymentContext,
    durationMinutes: 60,
    orderType: mockCheckoutOrderResult.orderType ?? "INITIAL",
    remoteDoctor: undefined,
    isFollowUp: Boolean(mockCheckoutOrderResult.isFollowUp),
    followUpOrderChanged: false,
    billingOrder: mockCheckoutOrderResult.billingOrder,
    holdDeadline: Infinity,
    serverContext: { consultationId: "cons-1" },
    isContextLoading: false,
    isContextFetching: false,
    isContextError: false,
    refetchContext: jest.fn(),
    appliedPromo: undefined,
    setAppliedPromo: mockSetAppliedPromo,
    promoDiscount: 0,
    setPromoDiscount: mockSetPromoDiscount,
    selectedMethod: "bca_va",
    setSelectedMethod: jest.fn(),
    isCreatingOrder: false,
    setIsCreatingOrder: jest.fn(),
    orderError: null,
    setOrderError: mockSetOrderError,
    isLockedOrderExpired: false,
    isOrderPastDeadline: false,
    lockedActiveChannel: "BC",
    validDuration: true,
    baseQuote: { totalAmount: 150000, adminFee: 0 },
    basePrice: 150000,
    paymentMethodsQuery: { data: { groups: [] }, isLoading: false, isError: false },
    resolvedMethodGroups: [],
    doctorName: "Laras Utami",
    doctorRole: "Psikolog Klinis",
    doctorAvatar: "",
    paymentEnabled: true,
    paymentUnavailable: false,
    resolvedMethodItem: { key: "bca_va", channelCode: "BC", methodType: "VIRTUAL_ACCOUNT", available: true },
    resolvedGatewayChannel: "BC",
    channelQuote: { refetch: jest.fn() },
    quote: { totalAmount: 150000, adminFee: 0, estimateExpiresAt: "2027-01-01T00:00:00Z" },
    effectiveDiscount: 0,
    adminFee: 0,
    totalAmount: 150000,
    priceReady: true,
    priceFailed: false,
  }),
}));

jest.mock("@/features/payment/usePaymentStatus", () => ({
  usePaymentStatus: () => ({
    router: mockRouterObj,
    doctorName: "Laras Utami",
    method: "bca_va",
    channelCode: "BC",
    paymentContextQuery: mockPaymentContext,
    serverContext: { consultationId: "cons-1" },
    activeMode: mockPaymentContext.activeMode ?? "invoice",
    setActiveMode: jest.fn(),
    paymentResult: { billingOrderId: "ord-1", transactionStatus: "SUCCESS", grossAmount: 150000 },
    isCheckingStatus: false,
    serverReason: null,
    setServerReason: jest.fn(),
    lastInstructionMode: "va",
    paymentInvoiceQuery: { data: undefined },
    billingOrder: mockCheckoutOrderResult.billingOrder ?? {
      id: "ord-1",
      consultationId: "cons-1",
      orderType: "INITIAL",
      paymentStatus: "PAID",
      grossAmount: 150000,
      discountAmount: 0,
      totalAmount: 150000,
    },
    totalAmount: 150000,
    isBillingOrderPaid: true,
    canShowInvoice: true,
    isBillingOrderExpired: false,
    handleCheckStatus: jest.fn(),
  }),
}));

import { useCheckout } from "@/features/payment/useCheckout";
import { usePaymentInstructions } from "@/features/payment/usePaymentInstructions";
import { usePatientChat } from "@/features/consultation/patient/usePatientChat";
import PaymentScreen from "@/features/payment/PaymentScreen";

beforeEach(() => {
  backCallbacks.length = 0;
  mockParams = { consultationId: "cons-1" };
  mockNavRoutes = [
    { name: "patient/dashboard" },
    { name: "patient/triage" },
    { name: "patient/matching" },
    { name: "patient/checkout" },
    { name: "patient/payment-regular" },
    { name: "patient/chat-room" },
  ];
  mockPaymentContext = {
    consultationStatus: "WAITING",
    activeMode: "invoice",
    billingOrder: { id: "ord-1", consultationId: "cons-1", orderType: "INITIAL", paymentStatus: "PAID" },
  };
  mockCheckoutOrderResult = {
    orderType: "INITIAL",
    isFollowUp: false,
    billingOrder: {
      id: "ord-1",
      consultationId: "cons-1",
      orderType: "INITIAL",
      paymentStatus: "PAID",
      grossAmount: 150000,
      discountAmount: 0,
      totalAmount: 150000,
    },
  };
  mockConsultData = { id: "cons-1", status: "ACTIVE", roomId: "room-1", durationMinutes: 60 };
  mockActiveContext = { consultationId: "cons-1", status: "ACTIVE", roomId: "room-1", practitionerId: "prac-1" };
  jest.clearAllMocks();
});

describe("Item 5 (P1): Safe Post-Payment & Chat Back Navigation", () => {
  it("handles physical Back in ChatRoom even when all modals are closed and never returns to Checkout/Payment", () => {
    renderHook(() => usePatientChat());
    expect(backCallbacks.length).toBeGreaterThan(0);

    let handled: boolean | null | undefined = false;
    act(() => {
      handled = backCallbacks[backCallbacks.length - 1]();
    });

    expect(handled).toBe(true);
    // Must exit to Dashboard (dismissTo Dashboard or replace Dashboard), never router.back() into checkout
    const exitedToDashboard =
      mockRouterObj.dismissTo.mock.calls.some(([arg]) => arg === ROUTES.PATIENT.DASHBOARD) ||
      mockRouterObj.replace.mock.calls.some(([arg]) => arg === ROUTES.PATIENT.DASHBOARD);
    expect(exitedToDashboard).toBe(true);
    expect(mockRouterObj.back).not.toHaveBeenCalled();
  });

  it("clears checkout/payment stack when proceeding from paid Invoice to ChatRoom", () => {
    mockNavRoutes = [
      { name: "patient/dashboard" },
      { name: "patient/triage" },
      { name: "patient/matching" },
      { name: "patient/checkout" },
      { name: "patient/payment-regular" },
    ];
    const { result } = renderHook(() =>
      usePaymentInstructions({ params: { channelCode: "BC" }, consultationId: "cons-1" }),
    );

    act(() => {
      result.current.handleProceedToChatRoom();
    });

    // Stack must drop checkout/payment-regular before opening ChatRoom
    expect(mockRouterObj.dismissTo).toHaveBeenCalledWith(ROUTES.PATIENT.DASHBOARD);
    expect(mockRouterObj.push).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: ROUTES.PATIENT.CHAT_ROOM }),
    );
  });

  it("clears checkout/payment stack when pressing physical Back from paid Invoice", () => {
    mockNavRoutes = [
      { name: "patient/dashboard" },
      { name: "patient/history" },
      { name: "patient/checkout" },
      { name: "patient/payment-regular" },
    ];
    const view = render(<PaymentScreen />);
    expect(backCallbacks.length).toBeGreaterThan(0);

    act(() => {
      backCallbacks[backCallbacks.length - 1]();
    });

    // Must dismiss checkout + payment-regular down to history, not leave checkout on stack!
    expect(mockRouterObj.dismissTo).toHaveBeenCalledWith(ROUTES.PATIENT.HISTORY);
    view.unmount();
  });

  it("redirects immediately away from Checkout when a FOLLOW_UP billing order is already PAID", () => {
    mockCheckoutOrderResult = {
      orderType: "INITIAL",
      isFollowUp: true,
      billingOrder: {
        id: "ord-fu",
        consultationId: "cons-1",
        orderType: "FOLLOW_UP",
        paymentStatus: "PAID",
      },
    };
    mockNavRoutes = [
      { name: "patient/dashboard" },
      { name: "patient/history" },
      { name: "patient/checkout" },
    ];

    renderHook(() => useCheckout());

    const leftPaidFollowUpCheckout =
      mockRouterObj.dismissTo.mock.calls.some(
        ([arg]) => arg?.pathname === ROUTES.PATIENT.HISTORY,
      ) ||
      mockRouterObj.replace.mock.calls.some(
        ([arg]) => arg?.pathname === ROUTES.PATIENT.HISTORY,
      );
    expect(leftPaidFollowUpCheckout).toBe(true);
  });

  it("allows going back from pending VA PaymentScreen to Checkout BEFORE payment without losing state", () => {
    mockPaymentContext = { consultationStatus: "WAITING", activeMode: "va" };
    mockCheckoutOrderResult = {
      orderType: "INITIAL",
      isFollowUp: false,
      billingOrder: {
        id: "ord-1",
        consultationId: "cons-1",
        orderType: "INITIAL",
        paymentStatus: "PENDING",
        totalAmount: 150000,
        grossAmount: 150000,
        discountAmount: 0,
      },
    };
    const view = render(<PaymentScreen />);
    act(() => {
      backCallbacks[backCallbacks.length - 1]();
    });
    expect(mockRouterObj.back).toHaveBeenCalledTimes(1);
    view.unmount();
  });

  it("proceeds to PAYMENT_REGULAR for valid PENDING order and blocks mismatched order details", async () => {
    mockPaymentContext = { consultationStatus: "WAITING", activeMode: "va" };
    mockCheckoutOrderResult = {
      orderType: "INITIAL",
      isFollowUp: false,
      billingOrder: {
        id: "ord-pending",
        consultationId: "cons-1",
        orderType: "INITIAL",
        payerType: "SELF_PAY",
        paymentStatus: "PENDING",
        durationMinutes: 60,
        totalAmount: 150000,
        grossAmount: 150000,
        discountAmount: 0,
        gatewayChannel: "BC",
      },
    };
    const { result, rerender } = renderHook(() => useCheckout());

    await act(async () => {
      await result.current.handlePay();
    });

    expect(mockRouterObj.push).toHaveBeenCalledWith({
      pathname: ROUTES.PATIENT.PAYMENT_REGULAR,
      params: {
        consultationId: "cons-1",
        billingOrderId: "ord-pending",
        method: "bca_va",
        mode: "va",
        channelCode: "BC",
      },
    });

    mockCheckoutOrderResult = {
      ...mockCheckoutOrderResult,
      billingOrder: {
        ...mockCheckoutOrderResult.billingOrder,
        totalAmount: 200000,
      },
    };
    rerender({});
    await act(async () => {
      await result.current.handlePay();
    });
    expect(mockSetOrderError).toHaveBeenCalledWith(
      "Rincian tagihan berubah. Periksa kembali nominal dan durasi sebelum membayar.",
    );

    act(() => {
      result.current.handleRemovePromo();
    });
    expect(mockSetAppliedPromo).toHaveBeenCalledWith(undefined);
    expect(mockSetPromoDiscount).toHaveBeenCalledWith(0);
  });
});
