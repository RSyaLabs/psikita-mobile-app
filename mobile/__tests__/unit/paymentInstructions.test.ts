import React from "react";
import { render, screen } from "@testing-library/react-native";
import { PaymentMethodSelector } from "../../src/components/patient/payment/PaymentMethodSelector";
import { instructionMode, resolvePaymentChannelDisplay } from "../../src/features/payment/instructions";

it("does not confuse a Danamon transfer with DANA", () => {
  expect(instructionMode("VA_DANAMON")).toBe("va");
  expect(resolvePaymentChannelDisplay("VA_DANAMON").bankLabel).toBe("BANK DANAMON");
  expect(instructionMode("EWALLET_DANA")).toBe("dana");
});

it("maps all supported VA and e-wallet channels to distinct labels", () => {
  expect(resolvePaymentChannelDisplay("MAYBANK")).toEqual({
    bankLabel: "BANK MAYBANK",
    methodLabel: "Maybank Virtual Account",
  });
  expect(resolvePaymentChannelDisplay("ATM_BERSAMA").methodLabel).toBe(
    "ATM Bersama Virtual Account",
  );
  expect(resolvePaymentChannelDisplay("ARTHA_GRAHA").methodLabel).toBe(
    "Artha Graha Virtual Account",
  );
  expect(resolvePaymentChannelDisplay("BNC").methodLabel).toBe(
    "Bank Neo Commerce Virtual Account",
  );
  expect(resolvePaymentChannelDisplay("LINKAJA_FIXED").methodLabel).toBe("LinkAja");
  expect(resolvePaymentChannelDisplay("JENIUS_PAY").methodLabel).toBe("Jenius Pay");
  expect(resolvePaymentChannelDisplay("SHOPEEPAY_LINK").methodLabel).toBe(
    "ShopeePay (Akun Tertaut)",
  );
  expect(resolvePaymentChannelDisplay("OVO_LINK").methodLabel).toBe("OVO (Akun Tertaut)");
  expect(instructionMode("LINKAJA_FIXED")).toBe("wallet");
  expect(instructionMode("JENIUS_PAY")).toBe("wallet");
});

it("honors channel type and never defaults an unknown channel to a bank", () => {
  expect(instructionMode("QRIS_SHOPEEPAY")).toBe("qris");
  expect(instructionMode("EWALLET_OVO")).toBe("wallet");
  expect(instructionMode("")).toBeUndefined();
  expect(instructionMode("UNKNOWN")).toBeUndefined();
  expect(resolvePaymentChannelDisplay("VIRTUAL_ACCOUNT").methodLabel).toBe(
    "Virtual Account",
  );
  expect(resolvePaymentChannelDisplay("UNKNOWN").bankLabel).toBe("Bank");
});

it("displays Biaya pembayaran for gateway fees and wraps status badges", () => {
  render(
    React.createElement(PaymentMethodSelector, {
      paymentEnabled: true,
      groups: [
        {
          groupName: "Virtual Account",
          methodType: "VIRTUAL_ACCOUNT",
          methods: [
            {
              key: "VA_BCA",
              name: "BCA Virtual Account",
              methodType: "VIRTUAL_ACCOUNT",
              channelCode: "BCA",
              available: true,
              providerVerified: true,
              fee: { amount: 4000, currency: "IDR" },
              feeBearer: "PATIENT",
              totalPayable: { amount: 154000, currency: "IDR" },
            },
            {
              key: "VA_BNI",
              name: "BNI Virtual Account",
              methodType: "VIRTUAL_ACCOUNT",
              channelCode: "BNI",
              available: false,
              providerVerified: false,
              fee: { amount: 0, currency: "IDR" },
              feeBearer: "INCLUDED",
              totalPayable: { amount: 150000, currency: "IDR" },
              disabledReason: "FEE_UNDER_REVIEW",
            },
          ],
        },
      ],
    }),
  );

  expect(screen.getByText("BCA Virtual Account")).toBeTruthy();
  expect(screen.getByText("Biaya pembayaran Rp 4.000")).toBeTruthy();
  expect(screen.getByText("BNI Virtual Account")).toBeTruthy();
  expect(screen.getByText("Biaya sedang ditinjau")).toBeTruthy();
});
