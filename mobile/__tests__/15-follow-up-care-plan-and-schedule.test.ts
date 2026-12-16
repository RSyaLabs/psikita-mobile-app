import fs from "fs";
import path from "path";

describe("15. Post-Consultation Follow-up & Care Plan (Screens 48-51)", () => {
  const followUpsDir = path.resolve(
    __dirname,
    "../src/components/patient/follow-ups",
  );
  const routeFile = path.resolve(
    __dirname,
    "../app/(patient)/patient/follow-ups.tsx",
  );

  describe("Screen 49: FollowUpSchedulePickerView (HS4 · Pilih jadwal lanjutan)", () => {
    const pickerFile = path.join(
      followUpsDir,
      "FollowUpSchedulePickerView.tsx",
    );

    it("should exist and define FollowUpSchedulePickerView component", () => {
      expect(fs.existsSync(pickerFile)).toBe(true);
      const content = fs.readFileSync(pickerFile, "utf-8");
      expect(content).toContain("export function FollowUpSchedulePickerView");
      expect(content).toContain("Pilih jadwal lanjutan");
      expect(content).toContain("PILIH TANGGAL");
      expect(content).toContain("PILIH JAM");
    });

    it("should provide horizontal date options and 3-column time slot grid", () => {
      const content = fs.readFileSync(pickerFile, "utf-8");
      expect(content).toContain("dateOptions");
      expect(content).toContain("timeSlots");
      expect(content).toContain("handleSelectDate");
      expect(content).toContain("handleSelectTime");
    });

    it("should display server deadline guidance and checkout CTA", () => {
      const content = fs.readFileSync(pickerFile, "utf-8");
      expect(content).toContain("Selesaikan pembayaran sebelum batas waktu yang tertera pada tagihan.");
      expect(content).toContain("Pesan & Lanjut Bayar");
      expect(content).toContain("onProceedToCheckout");
    });
  });

  describe("Screen 50: FollowUpConfirmedView (HS5 · Jadwal lanjutan terkonfirmasi)", () => {
    const confirmedFile = path.join(followUpsDir, "FollowUpConfirmedView.tsx");

    it("should exist and define FollowUpConfirmedView component", () => {
      expect(fs.existsSync(confirmedFile)).toBe(true);
      const content = fs.readFileSync(confirmedFile, "utf-8");
      expect(content).toContain("export function FollowUpConfirmedView");
      expect(content).toContain("Jadwal lanjutan terkonfirmasi");
      expect(content).toContain("Lihat jadwal Anda untuk rincian sesi.");
    });

    it("should display order summary DL card with practitioner, time, format, and fee", () => {
      const content = fs.readFileSync(confirmedFile, "utf-8");
      expect(content).toContain("Praktisi");
      expect(content).toContain("Tanggal");
      expect(content).toContain("Format");
      expect(content).toContain("Total dibayar");
    });

    it("should provide add to calendar button and reschedule notice", () => {
      const content = fs.readFileSync(confirmedFile, "utf-8");
      expect(content).toContain("Bagikan jadwal");
      expect(content).toContain("Kamu bisa mengubah jadwal sampai");
      expect(content).toContain("Lihat Jadwalku");
      expect(content).toContain("Ke Beranda");
    });
  });

  describe("Route Orchestration & Parity: follow-ups.tsx", () => {
    it("limits patient follow-ups to scheduling and recommendations", () => {
      expect(fs.existsSync(routeFile)).toBe(true);
      const content = fs.readFileSync(routeFile, "utf-8");
      expect(content).not.toContain("CarePlanDetailView");
      expect(content).toContain("FollowUpSchedulePickerView");
      expect(content).toContain("FollowUpConfirmedView");
      expect(content).toContain("FollowUpRecommendationView");
      expect(content).not.toContain("guest");
    });

    it("requires login for follow-ups of patient layout", () => {
      const layoutFile = path.resolve(__dirname, "../app/(patient)/_layout.tsx");
      const content = fs.readFileSync(layoutFile, "utf-8");
      expect(content).toContain('<Stack.Screen name="patient/follow-ups" />');
      expect(content).not.toContain("isPublicGuestRoute");
    });

    it("should strictly respect the Rule of 14px (zero text-xs and zero size='xs')", () => {
      const filesToCheck = [
        routeFile,
        path.join(followUpsDir, "FollowUpSchedulePickerView.tsx"),
        path.join(followUpsDir, "FollowUpConfirmedView.tsx"),
        path.join(followUpsDir, "FollowUpRecommendationView.tsx"),
      ];

      for (const file of filesToCheck) {
        const content = fs.readFileSync(file, "utf-8");
        const lines = content.split("\n");
        lines.forEach((line, idx) => {
          expect({
            file: path.basename(file),
            line: idx + 1,
            hasTextXs: /\btext-xs\b/.test(line),
          }).toEqual({
            file: path.basename(file),
            line: idx + 1,
            hasTextXs: false,
          });

          expect({
            file: path.basename(file),
            line: idx + 1,
            hasSizeXs: /size=["']xs["']/.test(line),
          }).toEqual({
            file: path.basename(file),
            line: idx + 1,
            hasSizeXs: false,
          });
        });
      }
    });
  });
});
