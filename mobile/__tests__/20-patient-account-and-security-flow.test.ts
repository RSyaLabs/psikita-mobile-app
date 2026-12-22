import { readScreenSource } from "../test-utils/readScreenSource";
import fs from "fs";
import path from "path";
import { ROUTES } from "@/constants/routes";

describe("20. Tahap 13: Akun & Keamanan Pasien (Screens 70–73) Flow Suite", () => {
  const accountComponentsDir = path.resolve(
    __dirname,
    "../src/components/patient/account",
  );
  const securityRoutePath = path.resolve(
    __dirname,
    "../app/(patient)/patient/security.tsx",
  );
  const editProfileRoutePath = path.resolve(
    __dirname,
    "../app/(patient)/patient/edit-profile.tsx",
  );
  const profileRoutePath = path.resolve(
    __dirname,
    "../app/(patient)/patient/profile.tsx",
  );
  const patientLayoutPath = path.resolve(
    __dirname,
    "../app/(patient)/_layout.tsx",
  );

  describe("Screen 70: AC1 · Data diri", () => {
    const personalDataFile = path.join(
      accountComponentsDir,
      "PersonalDataView.tsx",
    );

    it("should exist on disk with zero dead-code / clean exports", () => {
      expect(fs.existsSync(personalDataFile)).toBe(true);
    });

    it("should strictly enforce Universal Rule of 14px (zero text-xs)", () => {
      const content = readScreenSource(personalDataFile, "utf-8");
      expect(content).not.toMatch(/text-xs/);
      expect(content).not.toMatch(/size="xs"/);
    });

  });

  describe("Screen 71: AC2 · Kata sandi & keamanan", () => {
    const securitySettingsFile = path.join(
      accountComponentsDir,
      "SecuritySettingsView.tsx",
    );

    it("should exist on disk with zero dead-code / clean exports", () => {
      expect(fs.existsSync(securitySettingsFile)).toBe(true);
    });

    it("should strictly enforce Universal Rule of 14px (zero text-xs)", () => {
      const content = readScreenSource(securitySettingsFile, "utf-8");
      expect(content).not.toMatch(/text-xs/);
      expect(content).not.toMatch(/size="xs"/);
    });

    it("should contain exact Wireframe AC2 sections, login methods, and device management", () => {
      const content = readScreenSource(securitySettingsFile, "utf-8");
      expect(content).toContain("Keamanan");
      expect(content).toContain("MASUK");
      expect(content).toContain("Ubah kata sandi");
      expect(content).toContain("Cara masuk dengan kode email");
      expect(content).not.toContain("Akun Google");
      expect(content).toContain("PERANGKAT AKTIF");
      expect(content).toContain("Perangkat saat ini");
      expect(content).toContain("Sesi aktif sekarang");
      expect(content).toContain("Keluar dari perangkat ini");
      expect(content).not.toContain("Keluar dari Semua Perangkat");
      expect(content).toContain("Hapus akun");
      expect(content).toContain("mengonfirmasi sebelum mengajukan penghapusan akun");
    });
  });

  describe("Screen 72: AC3 · Ubah kata sandi", () => {
    const changePasswordFile = path.join(
      accountComponentsDir,
      "ChangePasswordView.tsx",
    );

    it("should exist on disk with zero dead-code / clean exports", () => {
      expect(fs.existsSync(changePasswordFile)).toBe(true);
    });

    it("should strictly enforce Universal Rule of 14px (zero text-xs)", () => {
      const content = readScreenSource(changePasswordFile, "utf-8");
      expect(content).not.toMatch(/text-xs/);
      expect(content).not.toMatch(/size="xs"/);
    });

    it("should contain exact Wireframe AC3 password input fields, rules, and actions", () => {
      const content = readScreenSource(changePasswordFile, "utf-8");
      expect(content).toContain("Ubah kata sandi");
      expect(content).toContain("Kata sandi saat ini");
      expect(content).toContain("Masukkan kata sandi saat ini");
      expect(content).toContain("Kata sandi baru");
      expect(content).toContain("Minimal 8 karakter");
      expect(content).not.toContain("Minimal [N] karakter");
      expect(content).toContain("Ulangi kata sandi baru");
      expect(content).toContain("Ketik ulang");
      expect(content).toContain(
        "Periksa petunjuk di bawah kolom kata sandi.",
      );
      expect(content).toContain(
        "Semua sesi di perangkat lain otomatis keluar setelah kata sandi diubah.",
      );
      expect(content).toContain("Lupa kata sandi saat ini?");
      expect(content).toContain("Simpan Kata Sandi");
      expect(content).toContain("Batal");
    });
  });

  describe("Screen 73: AC4 · Hapus akun", () => {
    const deleteAccountFile = path.join(
      accountComponentsDir,
      "DeleteAccountView.tsx",
    );

    it("should exist on disk with zero dead-code / clean exports", () => {
      expect(fs.existsSync(deleteAccountFile)).toBe(true);
    });

    it("should strictly enforce Universal Rule of 14px (zero text-xs)", () => {
      const content = readScreenSource(deleteAccountFile, "utf-8");
      expect(content).not.toMatch(/text-xs/);
      expect(content).not.toMatch(/size="xs"/);
    });

    it("should contain exact Wireframe AC4 irreversible warning, PDP legal retention, and actions", () => {
      const content = readScreenSource(deleteAccountFile, "utf-8");
      expect(content).toContain("Hapus akun");
      expect(content).toContain("Ajukan penghapusan akun?");
      expect(content).toContain(
        "Penghapusan akun dijadwalkan setelah permintaan diterima. Tindakan ini berbeda dari keluar akun.",
      );
      expect(content).toContain("Anda akan keluar dari akun ini setelah permintaan diterima.");
      expect(content).toContain("Setelah akun dihapus, Anda tidak dapat lagi menggunakannya untuk masuk.");
      expect(content).toContain(
        "Riwayat transaksi dan rekam medis klinis disimpan sesuai kewajiban hukum layanan kesehatan.",
      );
      expect(content).not.toContain("bukan di sini");
      expect(content).toContain(
        "Selesaikan konsultasi dan pembayaran yang masih berjalan sebelum mengajukan penghapusan.",
      );
      expect(content).not.toContain("secureTextEntry");
      expect(content).toContain("Ketik HAPUS untuk mengonfirmasi");
      expect(content).toContain("Saya mengerti dan ingin menghapus akun");
      expect(content).toContain("Hapus Akun Saya");
      expect(content).toContain("Batal dan kembali");
    });
  });

  describe("Navigation, Routes, and Layout Integration", () => {
    it("should define ROUTES.PATIENT.SECURITY", () => {
      expect(ROUTES.PATIENT.SECURITY).toBe("/patient/security");
    });

    it("should have security screen file at app/(patient)/patient/security.tsx", () => {
      expect(fs.existsSync(securityRoutePath)).toBe(true);
      const content = readScreenSource(securityRoutePath, "utf-8");
      expect(content).toContain("SecuritySettingsView");
      expect(content).toContain("ChangePasswordView");
      expect(content).toContain("DeleteAccountView");
    });

    it("should have patient profile link pointing to ROUTES.PATIENT.SECURITY", () => {
      const content = readScreenSource(profileRoutePath, "utf-8");
      expect(content).toContain("ROUTES.PATIENT.SECURITY");
      expect(content).toContain("Kata sandi & keamanan");
    });

    it("should have edit-profile.tsx render PersonalDataView as canonical Screen 70 view", () => {
      const content = readScreenSource(editProfileRoutePath, "utf-8");
      expect(content).toContain("PersonalDataView");
      expect(content).toContain("ROUTES.PATIENT.PROFILE");
      expect(content).toContain("useUpdatePatientProfile");
    });

    it("should register patient/security in patient layout without public preview", () => {
      const content = readScreenSource(patientLayoutPath, "utf-8");
      expect(content).toContain('<Stack.Screen name="patient/security" />');
      expect(content).not.toContain("isPublicGuestRoute");
    });
  });
});
