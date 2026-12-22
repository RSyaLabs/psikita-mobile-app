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
    "index.ts",
  ];

  it("should have all 3 modular diagnosis views and index in src/components/practitioner/diagnosis/", () => {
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
      expect(content).toContain("Pasien dapat membaca saran setelah hasil dikirim. Catatan klinis tetap pribadi.");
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
      expect(content).toContain("Isi sesuai kewenangan profesi Anda. Bagian ini tidak otomatis terlihat oleh pasien.");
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
    it("handles the three available result views and closes the disconnected follow-up route", () => {
      const content = readScreenSource(diagnosisRouteFile, "utf-8");
      expect(content).toContain("visibleView === \"complete-result\"");
      expect(content).toContain("visibleView === \"clinical-decision\"");
      expect(content).toContain("visibleView === \"care-plan\"");
      expect(content).toContain('params.view === "follow-up" ? "complete-result"');
      expect(content).not.toContain("params.guest");
    });
  });
});
