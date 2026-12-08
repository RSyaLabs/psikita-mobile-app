import fs from "fs";
import path from "path";

describe("Tahap 14.4: Pendapatan, Rekening Bank & Pajak Praktisi (Screens 93–97)", () => {
  const payoutDir = path.join(
    __dirname,
    "../src/components/practitioner/payout",
  );
  const historyRouteFile = path.join(
    __dirname,
    "../app/(practitioner)/practitioner/history.tsx",
  );

  const viewFiles = [
    "PractitionerEarningsView.tsx",
    "PayoutHistoryListView.tsx",
    "PayoutDetailView.tsx",
    "TaxProfileAgreementView.tsx",
    "BankAccountFormView.tsx",
    "index.ts",
  ];

  it("should have all 5 modular payout views and index in src/components/practitioner/payout/", () => {
    viewFiles.forEach((file) => {
      const fullPath = path.join(payoutDir, file);
      expect(fs.existsSync(fullPath)).toBe(true);
    });
  });

  describe("Screen 93: P1 · Pendapatan Praktisi", () => {
    it("should render OpenAPI earnings balances and keep query loading/error states explicit", () => {
      const content = fs.readFileSync(
        path.join(payoutDir, "PractitionerEarningsView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Pendapatan");
      expect(content).toContain("SALDO TERSEDIA");
      expect(content).toContain("availableAmount");
      expect(content).toContain("pendingAmount");
      expect(content).toContain("lockedAmount");
      expect(content).toContain("paidAmount");
      expect(content).toContain("DARI MANA UANGNYA SEKARANG");
      expect(content).toContain("Menunggu");
      expect(content).toContain("Dikunci");
      expect(content).toContain("Tersedia");
      expect(content).toContain("Sudah dibayar");
      expect(content).toContain("hasError");
      expect(content).toContain("LoadingState");
      expect(content).not.toContain("totalGross");
      expect(content).not.toContain("withheldTotal");
      expect(content).toContain("SYARAT PENCAIRAN");
      expect(content).toContain("Rekening bank");
      expect(content).toContain("Profil pajak");
      expect(content).toContain("Persetujuan pencairan");
      expect(content).toContain("Riwayat pencairan");
      expect(content).toContain("Pencairan diproses otomatis oleh sistem keuangan SeraPhany");
    });
  });

  describe("Screen 94: P2 · Riwayat Penarikan Insentif", () => {
    it("should verify PayoutHistoryListView contains payout items, policy reminders, and support link", () => {
      const content = fs.readFileSync(
        path.join(payoutDir, "PayoutHistoryListView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Riwayat transaksi pendapatan");
      expect(content).toContain("Pencairan berjalan otomatis sesuai jadwal");
      expect(content).toContain("rekening bank");
      expect(content).toContain("hasError");
      expect(content).toContain("Belum ada transaksi pendapatan");
      expect(content).toContain("Ada pertanyaan tentang transaksi?");
    });
  });

  describe("Screen 95: P3 · Detail Potongan & Transfer Bank", () => {
    it("should render only ledger-backed payout details and avoid invented transfer breakdowns", () => {
      const content = fs.readFileSync(
        path.join(payoutDir, "PayoutDetailView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Detail transaksi pendapatan");
      expect(content).toContain("Tanggal dicatat");
      expect(content).toContain("Tanggal pelepasan");
      expect(content).toContain("bukan konfirmasi bahwa dana sudah masuk ke rekening");
      expect(content).toContain("Hubungi Support");
      expect(content).not.toContain("Sesi termasuk");
      expect(content).not.toContain("Potongan");
      expect(content).not.toContain("Dihitung");
      expect(content).toContain("Kembali");
    });
  });

  describe("Screen 96: P4 · Profil Pajak & Persetujuan", () => {
    it("should show server-backed tax status and only submit fields supported by the API", () => {
      const content = fs.readFileSync(
        path.join(payoutDir, "TaxProfileAgreementView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Pajak &amp; persetujuan");
      expect(content).toContain("Dibutuhkan sebelum pencairan.");
      expect(content).toContain("NPWP");
      expect(content).toContain("isConfigured");
      expect(content).toContain("isVerified");
      expect(content).toContain("hasStatusError");
      expect(content).not.toContain("taxStatus");
      expect(content).toContain("Saya menyetujui perjanjian pencairan");
      expect(content).toContain(
        "Pemotongan pajak pencairan diterapkan otomatis sesuai ketentuan PPh Pasal 21 yang berlaku.",
      );
      expect(content).not.toContain("Belum ditetapkan");
      expect(content).toContain("Simpan");
      expect(content).toContain("Nanti saja");
    });
  });

  describe("Screen 97: P5 · Form & Verifikasi Rekening Bank", () => {
    it("should verify BankAccountFormView contains bank selector, account number, name, and policy note", () => {
      const content = fs.readFileSync(
        path.join(payoutDir, "BankAccountFormView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Rekening bank");
      expect(content).toContain("Gunakan nama yang sama dengan identitas dan rekening bank.");
      expect(content).toContain("Bank");
      expect(content).toContain("Nomor rekening");
      expect(content).toContain("Nama pemilik rekening");
      expect(content).toContain("Nomor rekening lama tidak dikirim kembali ke aplikasi.");
      expect(content).toContain("hasStatusError");
      expect(content).toContain("canSave");
      expect(content).toContain(
        "Data rekening akan divalidasi oleh sistem pencairan dana sebelum transfer diproses.",
      );
      expect(content).not.toContain("Belum ditetapkan");
      expect(content).toContain("Simpan Rekening");
      expect(content).toContain("Batal");
    });
  });

  describe("Universal Rule of 14px", () => {
    it("should strictly enforce zero text-xs or size=\"xs\" across all practitioner payout views", () => {
      viewFiles.forEach((file) => {
        const content = fs.readFileSync(path.join(payoutDir, file), "utf-8");
        expect(content).not.toContain("text-xs");
        expect(content).not.toContain('size="xs"');
      });
      const routeContent = fs.readFileSync(historyRouteFile, "utf-8");
      expect(routeContent).not.toContain("text-xs");
      expect(routeContent).not.toContain('size="xs"');
    });
  });

  describe("Practitioner History Route Integration", () => {
    it("should verify history.tsx cleanly routes through payout views and integrates with PractitionerTabBar", () => {
      const content = fs.readFileSync(historyRouteFile, "utf-8");
      expect(content).toContain("activeView === \"earnings\"");
      expect(content).toContain("activeView === \"payout-history\"");
      expect(content).toContain("activeView === \"payout-detail\"");
      expect(content).toContain("activeView === \"tax-profile\"");
      expect(content).toContain("activeView === \"bank-account\"");
      expect(content).toContain("<PractitionerTabBar activeTab=\"pendapatan\" />");
    });
  });
});
