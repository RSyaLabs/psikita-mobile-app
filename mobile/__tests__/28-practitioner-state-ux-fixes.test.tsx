import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  CompleteSessionResultView,
  ClinicalDecisionView,
  CarePlanEditorView,
  buildCarePlanSavePayload,
} from "../src/components/practitioner/diagnosis";
import { PractitionerSessionLobbyView } from "../src/components/practitioner/session";
import { SessionDetailView } from "../src/components/patient/history";
import {
  clearDiagnosisDraft,
  diagnosisDraftStore,
  EMPTY_DIAGNOSIS_DRAFT,
  loadPersistedDiagnosisDraft,
  persistDiagnosisDraft,
} from "../src/utils/diagnosis-draft";
import {
  buildPractitionerLobbySessions,
  computePractitionerSessionTiming,
  formatConsultationDiagnosisLabel,
  formatSessionDuration,
  isConsultationPendingResult,
  isConsultationResultSubmitted,
  resolvePrescriptionOptionFromDiagnosis,
  resolveTargetReviewDateIso,
  toLocalDateKey,
  type LobbySessionFilter,
} from "../src/utils/practitioner-session";
import type { ConsultationResponseDto } from "../src/types/api";

import { actionErrorMessage } from "../src/utils/action-error-message";
import { ApiError } from "../src/api/response";


it("replaces diagnostic errors with actionable messages", () => {
  const fallback = "Hasil sesi belum terkirim. Silakan coba lagi.";
  expect(actionErrorMessage(new ApiError("HTTP 500 /consultation/note", 500), fallback)).toBe(fallback);
  expect(actionErrorMessage(new ApiError("Gateway timeout", 408), fallback))
    .toBe("Periksa koneksi internet Anda, lalu coba lagi.");
  expect(actionErrorMessage(new Error("Record ID 123"), fallback)).toBe(fallback);
});

function makeConsultation(
  overrides: Partial<ConsultationResponseDto>,
): ConsultationResponseDto {
  return {
    id: "01TESTCONSULT0000000000001",
    patientId: "01TESTPATIENT0000000000001",
    practitionerId: "01TESTPRACT000000000000001",
    durationMinutes: 60,
    status: "WAITING",
    participants: [],
    createdAt: "2026-12-08T04:00:00.000Z",
    updatedAt: "2026-12-08T04:00:00.000Z",
    ...overrides,
  };
}

it("distinguishes a finished patient session from a published result", () => {
  const session = {
    id: "session-1",
    practitionerName: "Praktisi QA",
    date: "13/12/2026",
    status: "FINISHED" as const,
    resultAvailable: false,
  };
  const callbacks = {
    onBack: jest.fn(),
    onViewResults: jest.fn(),
    onScheduleFollowUp: jest.fn(),
    onRequestRefund: jest.fn(),
  };
  const { rerender } = render(<SessionDetailView session={session} {...callbacks} />);
  expect(screen.getByText("Hasil sedang disiapkan")).toBeTruthy();
  expect(screen.getByText("Lihat status hasil")).toBeTruthy();
  expect(screen.queryByText("Hasil tersedia")).toBeNull();

  rerender(<SessionDetailView session={{ ...session, resultAvailable: true }} {...callbacks} />);
  expect(screen.getByText("Hasil tersedia")).toBeTruthy();
  expect(screen.getByText("Lihat hasil konsultasi")).toBeTruthy();
  expect(screen.queryByText("Total dibayar")).toBeNull();
  expect(screen.queryByText("Format")).toBeNull();
  rerender(<SessionDetailView session={{ ...session, format: "Chat", followUpAvailable: true }} {...callbacks} />);
  expect(screen.getByText("Chat")).toBeTruthy();
  expect(screen.getByText("Sesi lanjutan dijadwalkan dengan praktisi yang sama.")).toBeTruthy();
});

describe("28. Practitioner State Management & UX Fixes (Post-Video Audit)", () => {
  describe("CompleteSessionResultView controlled draft survival & read-only detail mode", () => {
    it("preserves typed advice and needFollowUp selection when unmounting to another sub-view and returning", () => {
      function DiagnosisFlowHarness() {
        const [view, setView] = useState<"complete" | "other">("complete");
        const [advice, setAdvice] = useState("");
        const [followUp, setFollowUp] = useState({
          ...EMPTY_DIAGNOSIS_DRAFT.followUp, required: true,
        } as typeof EMPTY_DIAGNOSIS_DRAFT.followUp);

        if (view === "other") {
          return (
            <ClinicalDecisionView
              initialDiagnosis="F41.1 — Gangguan kecemasan menyeluruh"
              onSave={() => setView("complete")}
              onCancel={() => setView("complete")}
            />
          );
        }

        return (
          <CompleteSessionResultView
            patientName="Raka Pratama"
            initialDiagnosis="F41.1 — Gangguan kecemasan menyeluruh"
            advice={advice}
            onChangeAdvice={setAdvice}
            followUp={followUp}
            onChangeFollowUp={setFollowUp}
            reasonRequired={false}
            alertsReady documentReady alertPanel={null} documentPanel={null}
            onOpenClinicalDecision={() => setView("other")}
            onOpenCarePlan={() => setView("other")}
            onSubmitResult={() => {}}
            onSaveDraftAndExit={jest.fn()}
            onBack={() => {}}
          />
        );
      }

      render(<DiagnosisFlowHarness />);

      const adviceInput = screen.getByPlaceholderText(
        /Tulis saran yang akan dibaca pasien/i,
      );
      fireEvent.changeText(adviceInput, "Latihan pernapasan 5 menit setiap pagi.");
      fireEvent.press(screen.getByLabelText("Tidak perlu"));

      // Unmount CompleteSessionResultView by switching to ClinicalDecisionView
      fireEvent.press(screen.getByLabelText("Ubah opsi resep atau rujukan"));
      expect(screen.getByText("Keputusan klinis")).toBeTruthy();

      // Return to CompleteSessionResultView
      fireEvent.press(screen.getByText("Simpan"));

      const remountedInput = screen.getByPlaceholderText(
        /Tulis saran yang akan dibaca pasien/i,
      );
      expect(remountedInput.props.value).toBe(
        "Latihan pernapasan 5 menit setiap pagi.",
      );
      expect(screen.getByLabelText("Tidak perlu").props.accessibilityState).toMatchObject({
        selected: true,
      });
    });

    it("renders Detail hasil sesi in read-only mode without editable form controls when result is already submitted", () => {
      render(
        <CompleteSessionResultView
          patientName="Raka Pratama"
          initialDiagnosis="F41.1 — Gangguan kecemasan menyeluruh"
          advice="Lanjutkan jurnal harian dan kontrol 2 minggu lagi."
          followUp={{ required: true, days: "14", durationMinutes: 30, reason: "" }}
          onChangeAdvice={jest.fn()}
          onChangeFollowUp={jest.fn()}
          reasonRequired={false}
          alertsReady documentReady alertPanel={null} documentPanel={null}
          prescriptionOption="referral"
          carePlanTasks={[
            { id: "t1", title: "Latihan grounding", frequency: "2x sehari" },
          ]}
          carePlanValidUntil="20 Des 2026"
          isReadOnly={true}
          onOpenClinicalDecision={jest.fn()}
          onOpenCarePlan={jest.fn()}
          onViewNotes={jest.fn()}
          onSubmitResult={jest.fn()}
          onSaveDraftAndExit={jest.fn()}
          onBack={jest.fn()}
        />,
      );

      expect(screen.getByText("Detail hasil sesi")).toBeTruthy();
      expect(
        screen.getByText(/Hasil sesi ini sudah dikirim ke pasien/i),
      ).toBeTruthy();
      expect(
        screen.getByText("F41.1 — Gangguan kecemasan menyeluruh"),
      ).toBeTruthy();
      expect(
        screen.getByText("Lanjutkan jurnal harian dan kontrol 2 minggu lagi."),
      ).toBeTruthy();
      expect(screen.getByText("Latihan grounding")).toBeTruthy();
      expect(screen.getByText("2x sehari")).toBeTruthy();
      expect(screen.queryByText("Kirim Hasil")).toBeNull();
      expect(screen.queryByText("Simpan & lanjutkan nanti")).toBeNull();
      expect(
        screen.queryByPlaceholderText(/Tulis saran yang akan dibaca pasien/i),
      ).toBeNull();
    });
  });

  describe("ClinicalDecisionView validation & CarePlanEditorView auto-commit", () => {
    it("keeps manual input uncoded when the server returns no suggestions", () => {
      const onSave = jest.fn();
      render(<ClinicalDecisionView initialDiagnosis="" suggestedCodes={[]} onSave={onSave} onCancel={jest.fn()} />);
      expect(screen.queryByText(/F41\.1/)).toBeNull();
      fireEvent.changeText(screen.getByPlaceholderText("Tulis asesmen klinis dan temuan sesi"), "F99 catatan manual");
      fireEvent.press(screen.getByText("Simpan"));
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ diagnosis: "F99 catatan manual", coding: undefined }));
    });

    it("uses the code selected from the server catalogue", () => {
      const onSave = jest.fn();
      render(<ClinicalDecisionView initialDiagnosis="" suggestedCodes={[{ code: "F99", label: "Kode QA" }]}
        onSave={onSave} onCancel={jest.fn()} />);
      fireEvent.press(screen.getByLabelText("Kode QA"));
      fireEvent.press(screen.getByText("Simpan"));
      expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ coding: { system: "ICD10", code: "F99" } }));
    });

    it("shows inline validation error and blocks saving when diagnosis is empty", () => {
      const onSave = jest.fn();
      render(
        <ClinicalDecisionView
          initialDiagnosis=""
          onSave={onSave}
          onCancel={jest.fn()}
        />,
      );

      fireEvent.press(screen.getByText("Simpan"));
      expect(onSave).not.toHaveBeenCalled();
      expect(
        screen.getByText(/Pilih kode ICD-10 atau tulis asesmen klinis/i),
      ).toBeTruthy();
    });

    it("auto-commits unsubmitted pending task fields when saving care plan", () => {
      const payload = buildCarePlanSavePayload({
        tasks: [{ id: "1", title: "Jurnal tidur", frequency: "Malam hari" }],
        pendingTitle: "Latihan napas",
        pendingFrequency: "2x sehari",
        validUntil: "14 hari ke depan",
      });

      expect(payload.validUntil).toBe("14 hari ke depan");
      expect(payload.tasks).toHaveLength(2);
      expect(payload.tasks[1].title).toBe("Latihan napas");
      expect(payload.tasks[1].frequency).toBe("2x sehari");
    });

    it("requires a task name before saving a typed frequency", () => {
      const onSavePlan = jest.fn();
      render(<CarePlanEditorView onSavePlan={onSavePlan} onCancel={jest.fn()} />);
      fireEvent.changeText(screen.getByLabelText("Frekuensi tugas"), "2x sehari");
      expect(screen.getByText("Isi nama tugas untuk menyimpan frekuensinya.")).toBeTruthy();
      fireEvent.press(screen.getByRole("button", { name: "Simpan Rencana" }));
      expect(onSavePlan).not.toHaveBeenCalled();
      fireEvent.changeText(screen.getByLabelText("Nama tugas"), "Latihan napas");
      fireEvent.press(screen.getByRole("button", { name: "Simpan Rencana" }));
      expect(onSavePlan).toHaveBeenCalledWith({
        tasks: [expect.objectContaining({ title: "Latihan napas", frequency: "2x sehari" })],
        validUntil: "",
      });
    });
  });

  describe("PractitionerSessionLobbyView filter persistence & session utilities", () => {
    it("preserves controlled filter across lobby remounts and displays tab counts", () => {
      function LobbyHarness() {
        const [filter, setFilter] = useState<LobbySessionFilter>("completed");
        return (
          <PractitionerSessionLobbyView
            filter={filter}
            onChangeFilter={setFilter}
            sessions={[
              {
                id: "1",
                patientName: "Sari Dewi",
                timeLabel: "8 Des 10.00",
                statusLabel: "Menunggu",
                filter: "today",
                actionType: "session",
              },
              {
                id: "2",
                patientName: "Raka Pratama",
                timeLabel: "8 Des 11.01",
                statusLabel: "Selesai",
                filter: "completed",
                actionType: "session",
              },
            ]}
            onEnterSession={jest.fn()}
            onCompleteResult={jest.fn()}
          />
        );
      }

      render(<LobbyHarness />);
      expect(screen.getByText("Hari ini (1)")).toBeTruthy();
      expect(screen.getByText("Selesai (1)")).toBeTruthy();
      expect(screen.getByText("Raka Pratama")).toBeTruthy();
    });

    it("keeps ACTIVE and current/overdue WAITING consultations under today consistently with dashboard", () => {
      const now = new Date(2026, 11, 9, 9, 2, 0); // Dec 9, 2026 09:02 local
      const waitingFromYesterday = makeConsultation({
        id: "w-1",
        status: "WAITING",
        createdAt: new Date(2026, 11, 8, 11, 0, 0).toISOString(),
      });
      const futureWaiting = makeConsultation({
        id: "w-future",
        status: "WAITING",
        startedAt: new Date(2026, 11, 12, 10, 0, 0).toISOString(),
      });
      const finishedSubmitted = makeConsultation({
        id: "f-done",
        status: "FINISHED",
        resultStatus: "RESULT_SUBMITTED",
      });

      const items = buildPractitionerLobbySessions(
        [waitingFromYesterday, futureWaiting, finishedSubmitted],
        (id) => `Pasien ${id}`,
        now,
      );

      expect(items.find((i) => i.id === "w-1")?.filter).toBe("today");
      expect(items.find((i) => i.id === "w-future")?.filter).toBe("upcoming");
      expect(items.find((i) => i.id === "f-done")?.filter).toBe("completed");
      expect(toLocalDateKey(now)).toBe("2026-12-09");
    });

    it("keeps completed timing independent of missing publication status", () => {
      const session = makeConsultation({ status: "FINISHED", resultStatus: undefined, note: "Internal" });
      expect(computePractitionerSessionTiming(session, Date.now())).toEqual({
        statusLabel: "Sesi selesai", elapsed: "Selesai", remaining: "00:00",
      });
      expect(isConsultationPendingResult(session)).toBe(false);
      expect(isConsultationResultSubmitted(session)).toBe(false);
      const [item] = buildPractitionerLobbySessions([session], () => "Pasien QA", new Date());
      expect(item.statusLabel).toBe("Periksa status hasil");
      expect(item.actionType).toBe("session");
    });

    it("formats long overtime durations in hours and minutes instead of 1308:17", () => {
      expect(formatSessionDuration(125)).toBe("02:05");
      expect(formatSessionDuration(1308 * 60 + 17)).toBe("21j 48m");

      const startedMs = Date.parse("2026-12-08T00:00:00.000Z");
      const nowMs = startedMs + (1308 * 60 + 17) * 1000;
      const timing = computePractitionerSessionTiming(
        {
          status: "ACTIVE",
          durationMinutes: 60,
          startedAt: new Date(startedMs).toISOString(),
        },
        nowMs,
      );

      expect(timing.statusLabel).toBe("Waktu habis");
      expect(timing.elapsed).toContain("21j 48m");
      expect(timing.elapsed).not.toContain("1308");
      expect(timing.remaining).toBe("00:00");
    });

    it("accurately resolves result submission status and diagnosis labels", () => {
      const submitted = makeConsultation({
        status: "FINISHED",
        resultStatus: "RESULT_SUBMITTED",
      });
      const pending = makeConsultation({
        status: "FINISHED",
        resultStatus: "PENDING_RESULT",
      });

      expect(isConsultationResultSubmitted(submitted)).toBe(true);
      expect(isConsultationPendingResult(submitted)).toBe(false);
      expect(isConsultationResultSubmitted(pending)).toBe(false);
      expect(isConsultationPendingResult(pending)).toBe(true);

      expect(
        formatConsultationDiagnosisLabel({
          code: "F41.1",
          label: "Gangguan kecemasan menyeluruh",
        }),
      ).toBe("F41.1 — Gangguan kecemasan menyeluruh");
      expect(
        resolvePrescriptionOptionFromDiagnosis({
          needsPrescription: false,
          needsReferral: true,
        }),
      ).toBe("referral");

      const baseNow = Date.UTC(2026, 11, 9, 0, 0, 0);
      expect(resolveTargetReviewDateIso("7 hari ke depan", baseNow)).toBe(
        new Date(baseNow + 7 * 86400000).toISOString(),
      );
      expect(resolveTargetReviewDateIso("14 hari ke depan", baseNow)).toBe(
        new Date(baseNow + 14 * 86400000).toISOString(),
      );
      expect(resolveTargetReviewDateIso("2026-12-20", baseNow)).toBe(
        new Date("2026-12-20").toISOString(),
      );
    });

    it("persists and reloads diagnosis drafts from storage adapter cleanly", async () => {
      const SecureStore = require("expo-secure-store") as {
        getItemAsync: jest.Mock;
        setItemAsync: jest.Mock;
        deleteItemAsync: jest.Mock;
      };
      const store = new Map<string, string>();
      SecureStore.setItemAsync.mockImplementation(async (k: string, v: string) => {
        store.set(k, v);
      });
      SecureStore.getItemAsync.mockImplementation(
        async (k: string) => store.get(k) ?? null,
      );
      SecureStore.deleteItemAsync.mockImplementation(async (k: string) => {
        store.delete(k);
      });

      const key = "01TESTCONSULT_PERSIST";
      await persistDiagnosisDraft(key, {
        diagnosis: "F32.0 — Episode depresif ringan",
        advice: "Jaga pola tidur teratur.",
        followUp: { required: false, reason: "", days: "" },
        prescriptionOption: "none",
        carePlanTasks: [{ id: "1", title: "Jalan pagi", frequency: "Setiap hari" }],
        carePlanValidUntil: "14 hari ke depan",
      });

      // Clear in-memory cache to verify persisted reload path
      diagnosisDraftStore.delete(key);
      const reloaded = await loadPersistedDiagnosisDraft(key);
      expect(reloaded?.advice).toBe("Jaga pola tidur teratur.");
      expect(reloaded?.followUp.required).toBe(false);
      expect(reloaded?.carePlanTasks[0].title).toBe("Jalan pagi");

      await clearDiagnosisDraft(key);
      expect(diagnosisDraftStore.get(key)).toBeUndefined();
      expect(store.size).toBe(0);
    });

    it("orders draft writes and cleanup when a storage write is still pending", async () => {
      const SecureStore = jest.requireMock("expo-secure-store");
      const key = "ordered-draft";
      let finishFirstWrite!: () => void;
      const firstWrite = new Promise<void>((resolve) => {
        finishFirstWrite = resolve;
      });
      SecureStore.setItemAsync.mockClear();
      SecureStore.deleteItemAsync.mockClear();
      SecureStore.setItemAsync.mockImplementationOnce(() => firstWrite);

      const saveText = persistDiagnosisDraft(key, {
        ...EMPTY_DIAGNOSIS_DRAFT,
        advice: "Saran sebelumnya",
      });
      const saveEmpty = persistDiagnosisDraft(key, EMPTY_DIAGNOSIS_DRAFT);
      const clear = clearDiagnosisDraft(key);
      await Promise.resolve();
      expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();

      finishFirstWrite();
      await Promise.all([saveText, saveEmpty, clear]);
      expect(JSON.parse(SecureStore.setItemAsync.mock.calls[1][1]).advice).toBe("");
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
      expect(diagnosisDraftStore.has(key)).toBe(false);
    });

    it("skips obsolete autosaves but persists the latest explicit draft", async () => {
      const SecureStore = jest.requireMock("expo-secure-store");
      SecureStore.setItemAsync.mockClear();
      const key = "coalesced-draft";
      const writes = [
        persistDiagnosisDraft(key, { ...EMPTY_DIAGNOSIS_DRAFT, advice: "One" }, "autosave"),
        persistDiagnosisDraft(key, { ...EMPTY_DIAGNOSIS_DRAFT, advice: "Two" }, "autosave"),
        persistDiagnosisDraft(key, { ...EMPTY_DIAGNOSIS_DRAFT, advice: "Final" }),
      ];
      await expect(Promise.all(writes)).resolves.toEqual([true, true, true]);
      expect(SecureStore.setItemAsync).toHaveBeenCalledTimes(1);
      expect(JSON.parse(SecureStore.setItemAsync.mock.calls[0][1]).advice).toBe("Final");
      await clearDiagnosisDraft(key);
    });

    it("reports a failed device write while preserving the draft in memory", async () => {
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
      const SecureStore = jest.requireMock("expo-secure-store");
      const key = "failed-draft";
      const draft = { ...EMPTY_DIAGNOSIS_DRAFT, advice: "Masih bisa disalin" };
      SecureStore.setItemAsync.mockRejectedValueOnce(new Error("Storage unavailable"));

      try {
        await expect(persistDiagnosisDraft(key, draft)).resolves.toBe(false);
        expect(diagnosisDraftStore.get(key)?.advice).toBe(draft.advice);
        await clearDiagnosisDraft(key);
      } finally {
        warnSpy.mockRestore();
      }
    });
  });
});
