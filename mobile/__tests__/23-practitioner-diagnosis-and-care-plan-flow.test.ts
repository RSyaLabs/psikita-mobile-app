import { readScreenSource } from "../test-utils/readScreenSource";
import fs from "fs";
import path from "path";

describe("Tahap 14.3: Diagnosis Klinis, Editor Rencana Perawatan & Tindak Lanjut (Screens 89–92)", () => {
  const diagnosisDir = path.join(
    __dirname,
    "../src/components/practitioner/diagnosis",
  );
  const diagnosisRouteFile = path.join(
    __dirname,
    "../app/(practitioner)/practitioner/diagnosis.tsx",
  );

  const viewFiles = [
    "CompleteSessionResultView.tsx",
    "ClinicalDecisionView.tsx",
    "CarePlanEditorView.tsx",
    "FollowUpRecommendationsView.tsx",
    "index.ts",
  ];

  it("should have all 4 modular diagnosis views and index in src/components/practitioner/diagnosis/", () => {
    viewFiles.forEach((file) => {
      const fullPath = path.join(diagnosisDir, file);
      expect(fs.existsSync(fullPath)).toBe(true);
    });
  });

  describe("Screen 89: A1 · Selesaikan Hasil Sesi", () => {
    it("should verify CompleteSessionResultView contains banner, checklist, advice, follow up options, and submit", () => {
      const content = readScreenSource(
        path.join(diagnosisDir, "CompleteSessionResultView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Selesaikan hasil sesi");
      expect(content).toContain("Sesi sudah selesai. Pasien belum menerima hasil sampai kamu mengirimnya.");
      expect(content).toContain("Catatan klinis final");
      expect(content).toContain("Diagnosis / asesmen profesional");
      expect(content).toContain("Resep / rujukan: tidak diperlukan");
      expect(content).toContain("Saran untuk pasien");
      const followUp = readScreenSource(path.join(__dirname, "../src/features/session-results/FollowUpFields.tsx"), "utf8");
      expect(followUp).toContain("Perlu sesi lanjutan?");
      expect(followUp).toContain("Durasi sesi lanjutan");
      expect(followUp).toContain("Masa berlaku");
      expect(content).toContain("Rencana perawatan");
      expect(content).toContain("Kirim Hasil");
      expect(content).toContain("Simpan & lanjutkan nanti");
    });
  });

  describe("Screen 90: A2 · Diagnosis & Keputusan Klinis", () => {
    it("should verify ClinicalDecisionView contains professional assessment, prescription options, and save controls", () => {
      const content = readScreenSource(
        path.join(diagnosisDir, "ClinicalDecisionView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Keputusan klinis");
      expect(content).toContain("Isi sesuai kewenangan profesimu. Bagian ini tidak otomatis terlihat oleh pasien.");
      expect(content).toContain("Diagnosis / asesmen profesional");
      expect(content).toContain("Resep / rujukan");
      expect(content).toContain("Tidak diperlukan");
      expect(content).toContain("Rujukan ke profesional lain");
      expect(content).toContain("Resep dari dokter terkait");
      expect(content).not.toContain("Belum ditetapkan");
      expect(content).toContain("Simpan");
      expect(content).toContain("Batal");
    });
  });

  describe("Screen 92: A4 · Rekomendasi Tindak Lanjut", () => {
    it("should verify FollowUpRecommendationsView contains follow-up list, badges, and return action", () => {
      const content = readScreenSource(
        path.join(diagnosisDir, "FollowUpRecommendationsView.tsx"),
        "utf-8",
      );
      expect(content).toContain("Tindak lanjut");
      expect(content).toContain("Sesi lanjutan yang kamu rekomendasikan. Pasien memesan sendiri; tidak ada pencocokan ulang.");
      expect(content).toContain("Dipesan");
      expect(content).toContain("Menunggu");
      expect(content).toContain("Habis");
      expect(content).not.toContain("Status tindak lanjut dari server.");
      expect(content).toContain("Kembali ke Kasus");
    });
  });

  describe("Universal Rule of 14px", () => {
    it("should strictly enforce zero text-xs or size=\"xs\" across all practitioner diagnosis views", () => {
      viewFiles.forEach((file) => {
        const content = readScreenSource(path.join(diagnosisDir, file), "utf-8");
        expect(content).not.toContain("text-xs");
        expect(content).not.toContain('size="xs"');
      });
      const routeContent = readScreenSource(diagnosisRouteFile, "utf-8");
      expect(routeContent).not.toContain("text-xs");
      expect(routeContent).not.toContain('size="xs"');
    });
  });

  describe("Diagnosis Screen View State Controller", () => {
    it("should verify diagnosis.tsx cleanly handles all 4 views and mutation flows", () => {
      const content = readScreenSource(diagnosisRouteFile, "utf-8");
      expect(content).toContain("visibleView === \"complete-result\"");
      expect(content).toContain("visibleView === \"clinical-decision\"");
      expect(content).toContain("visibleView === \"care-plan\"");
      expect(content).toContain("visibleView === \"follow-up\"");
      expect(content).not.toContain("params.guest");
    });
  });
});
