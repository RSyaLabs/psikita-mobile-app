import { readScreenSource } from "../test-utils/readScreenSource";
import fs from "fs";
import path from "path";
import {
  resolvePaymentRouteMode,
} from "../src/utils/payment-route";
import { getTrustedDuitkuCheckoutUrl } from "../src/utils/payment-url";

describe("13. Tahap 6: Alur Pembayaran & Invoice (Wireframe Screens 33-42)", () => {
  const paymentDir = path.resolve(__dirname, "../src/components/patient/payment");
  const checkoutScreenPath = path.resolve(
    __dirname,
    "../app/(patient)/patient/checkout.tsx",
  );
  const paymentRegularScreenPath = path.resolve(
    __dirname,
    "../app/(patient)/patient/payment-regular.tsx",
  );

  describe("Payment route & trusted provider URL helpers", () => {
    it("should keep success redirects and invoice mode in checking until the server confirms payment", () => {
      expect(resolvePaymentRouteMode("success", "invoice")).toBe("checking");
      expect(resolvePaymentRouteMode(undefined, "invoice")).toBe("checking");
      expect(resolvePaymentRouteMode(undefined, "simulation")).toBeUndefined();
      expect(resolvePaymentRouteMode(undefined, "success")).toBeUndefined();
      expect(resolvePaymentRouteMode("failed", undefined)).toBe("failed");
      expect(resolvePaymentRouteMode("expired", undefined)).toBe("expired");
    });

    it("rejects sandbox links by default", () => {
      expect(getTrustedDuitkuCheckoutUrl("https://sandbox.duitku.com/pay")).toBeUndefined();
    });

    it("should only accept HTTPS provider links hosted by Duitku", () => {
      expect(
        getTrustedDuitkuCheckoutUrl("https://sandbox.duitku.com/pay?ref=123", true),
      ).toBe("https://sandbox.duitku.com/pay?ref=123");
      expect(
        getTrustedDuitkuCheckoutUrl(
          "https://sandbox.duitku.com.attacker.test/pay",
        ),
      ).toBeUndefined();
      expect(
        getTrustedDuitkuCheckoutUrl("javascript:alert(1)"),
      ).toBeUndefined();
      expect(
        getTrustedDuitkuCheckoutUrl("http://duitku.com/pay"),
      ).toBeUndefined();
    });
  });

  describe("Screen 33: Pembayaran & Ringkasan Checkout", () => {
    it("should verify checkout screen contains order summary, promo code, and payment method selector", () => {
      const checkoutContent = readScreenSource(checkoutScreenPath, "utf-8");
      expect(checkoutContent).toContain("PaymentOrderSummaryCard");
      expect(checkoutContent).toContain("PaymentPromoCodeInput");
      expect(checkoutContent).toContain("PaymentMethodSelector");
      expect(checkoutContent).toContain("Total bayar");
      expect(checkoutContent).toContain("Bayar");
    });

    it("should verify PaymentOrderSummaryCard has wireframe pricing breakdown and disclaimer", () => {
      const summaryFile = path.join(paymentDir, "PaymentOrderSummaryCard.tsx");
      const summaryContent = readScreenSource(summaryFile, "utf-8");
      expect(summaryContent).toContain("Biaya layanan");
      expect(summaryContent).toContain("Diskon");
      expect(summaryContent).toContain("Biaya pembayaran");
      expect(summaryContent).toContain("Total");
      expect(summaryContent).not.toContain("Semua nilai dihitung server");
    });

    it("should verify PaymentPromoCodeInput provides promo entry and removal actions", () => {
      const promoFile = path.join(paymentDir, "PaymentPromoCodeInput.tsx");
      const promoContent = readScreenSource(promoFile, "utf-8");
      expect(promoContent).toContain("Punya kode promo?");
      expect(promoContent).toContain("Pakai");
      expect(promoContent).toContain("Hapus");
    });
  });

  describe("Screen 34: Instruksi Pembayaran Virtual Account", () => {
    it("should verify VA screen includes VA number, copy buttons, ATM/m-Banking accordions, and wireframe buttons", () => {
      const vaFile = path.join(paymentDir, "PaymentInstructionVA.tsx");
      const vaContent = readScreenSource(vaFile, "utf-8");
      expect(vaContent).toContain("Selesaikan pembayaran");
      expect(vaContent).toContain("VIRTUAL ACCOUNT");
      expect(vaContent).toContain("Jumlah yang dibayar");
      expect(vaContent).toContain("CARA MEMBAYAR");
      expect(vaContent).toContain("Lewat ATM");
      expect(vaContent).toContain("Lewat m-Banking");
      expect(vaContent).toContain(
        "Sudah membayar? Periksa statusnya di bawah. Jangan membayar dua kali.",
      );
      expect(vaContent).toContain("Periksa pembayaran");
      expect(vaContent).toContain("Ganti metode pembayaran");
    });
  });

  describe("Screen 35: Bayar dengan QRIS", () => {
    it("should verify QRIS screen includes QR code box, zoom without simulated saving, and 4-step payment guide", () => {
      const qrisFile = path.join(paymentDir, "PaymentInstructionQRIS.tsx");
      const qrisContent = readScreenSource(qrisFile, "utf-8");
      expect(qrisContent).toContain("Bayar dengan QRIS");
      expect(qrisContent).toContain("Dibuat khusus untuk pesanan ini");
      expect(qrisContent).not.toContain("Tersimpan");
      expect(qrisContent).toContain("Perbesar");
      expect(qrisContent).toContain("CARA MEMBAYAR");
      expect(qrisContent).toContain(
        "Buka aplikasi bank atau e-wallet apa pun yang mendukung QRIS.",
      );
      expect(qrisContent).toContain(
        "Satu kode QR hanya untuk satu pembayaran. Jangan membayar dua kali.",
      );
      expect(qrisContent).toContain("Periksa pembayaran");
      expect(qrisContent).toContain("Ganti metode pembayaran");
    });
  });

  describe("Screens 36-38: E-Wallet Flow (Selection, ShopeePay & DANA)", () => {
    it("accepts the checkout wallet route and rejects the retired selector", () => {
      expect(resolvePaymentRouteMode(undefined, "wallet")).toBe("wallet");
      expect(resolvePaymentRouteMode(undefined, "ewallet-select")).toBeUndefined();
    });

    it("should verify E-wallet instruction screen displays 3-step timeline and deep-link CTAs", () => {
      const ewalletFile = path.join(paymentDir, "PaymentInstructionEwallet.tsx");
      const content = readScreenSource(ewalletFile, "utf-8");
      expect(content).toContain("Pembayaran dibuat");
      expect(content).toContain("Menunggu konfirmasi");
      expect(content).toContain("Kembali dari");
      expect(content).toContain("belum berarti pembayaran berhasil");
      expect(content).toContain("Buka ");
      expect(content).toContain("Ganti e-wallet");
    });
  });

  describe("Screens 39-42: Status Polling, Invoice, Gagal & Kedaluwarsa", () => {
    it("should verify Screen 39 status checking screen renders polling radar and action buttons", () => {
      const checkingFile = path.join(paymentDir, "PaymentStatusChecking.tsx");
      const content = readScreenSource(checkingFile, "utf-8");
      expect(content).toContain("Menunggu konfirmasi pembayaran");
      expect(content).toContain("Menunggu konfirmasi penyedia pembayaran");
      expect(content).toContain("Langkah berikutnya: lihat bukti pembayaran");
      expect(content).toContain("Periksa pembayaran");
      expect(content).toContain("Lihat petunjuk pembayaran");
    });

    it("should verify Screen 40 Invoice screen renders official invoice details and server confirmation note", () => {
      const invoiceFile = path.join(paymentDir, "PaymentInvoiceView.tsx");
      const content = readScreenSource(invoiceFile, "utf-8");
      expect(content).toContain("INVOICE");
      expect(content).toContain("Tanggal");
      expect(content).toContain("Layanan");
      expect(content).toContain("Metode");
      expect(content).toContain("Status");
      expect(content).toContain("Bagikan Nomor Invoice");
      expect(content).not.toContain("Invoice tampil dari data server");
    });

    it("should verify Screen 41 Failed and Screen 42 Expired views render semantic alerts", () => {
      const failedFile = path.join(paymentDir, "PaymentFailedView.tsx");
      const failedContent = readScreenSource(failedFile, "utf-8");
      expect(failedContent).toContain("Pembayaran tidak berhasil");
      expect(failedContent).toContain("Pilih metode lain");
      expect(failedContent).toContain("Periksa pembayaran");

      const expiredFile = path.join(paymentDir, "PaymentExpiredView.tsx");
      const expiredContent = readScreenSource(expiredFile, "utf-8");
      expect(expiredContent).toContain("Waktu pembayaran habis");
      expect(expiredContent).toContain("Kembali ke pembayaran");
      expect(expiredContent).toContain("Periksa pembayaran");
    });
  });

  describe("Rule of 14px: Zero Sub-14px Typography in Payment Screens", () => {
    it("should ensure zero text-xs or size=\"xs\" in all Tahap 6 payment files", () => {
      const paymentFiles = fs.readdirSync(paymentDir);
      for (const file of paymentFiles) {
        if (!file.endsWith(".tsx")) continue;
        const filePath = path.join(paymentDir, file);
        const fileContent = readScreenSource(filePath, "utf-8");
        expect(fileContent).not.toMatch(/\btext-xs\b/);
        expect(fileContent).not.toMatch(/size=["']xs["']/);
      }

      const checkoutContent = readScreenSource(checkoutScreenPath, "utf-8");
      expect(checkoutContent).not.toMatch(/\btext-xs\b/);
      expect(checkoutContent).not.toMatch(/size=["']xs["']/);

      const paymentRegularContent = readScreenSource(
        paymentRegularScreenPath,
        "utf-8",
      );
      expect(paymentRegularContent).not.toMatch(/\btext-xs\b/);
      expect(paymentRegularContent).not.toMatch(/size=["']xs["']/);
    });
  });
});
