import React from "react";
import { BackHandler } from "react-native";
import { render, fireEvent, waitFor, renderHook, act } from "@testing-library/react-native";

const mockStorage = new Map<string, string>();
jest.mock("@/utils/storage", () => ({
  secureStorage: {
    getItem: jest.fn(async (k: string) => mockStorage.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => {
      mockStorage.set(k, v);
    }),
    removeItem: jest.fn(async (k: string) => {
      mockStorage.delete(k);
    }),
  },
}));

const mockBackCallbacks: Array<() => boolean | null | undefined> = [];
jest.spyOn(BackHandler, "addEventListener").mockImplementation((_evt, cb) => {
  mockBackCallbacks.push(cb);
  return {
    remove: () => {
      const idx = mockBackCallbacks.indexOf(cb);
      if (idx >= 0) mockBackCallbacks.splice(idx, 1);
    },
  };
});

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require("react");
    React.useEffect(() => cb(), [cb]);
  },
}));

const mockToastShow = jest.fn();
jest.mock("@/components/ui", () => {
  const actual = jest.requireActual("@/components/ui");
  return {
    ...actual,
    useToast: () => ({ show: mockToastShow }),
  };
});

const mockQuestions = Array.from({ length: 9 }, (_, idx) => ({
  id: `q${idx + 1}`,
  questionText: `Pertanyaan ${idx + 1}?`,
  options: [
    { value: 0, label: "Tidak pernah" },
    { value: 1, label: "Beberapa hari" },
    { value: 2, label: "Lebih dari separuh" },
    { value: 3, label: "Hampir setiap hari" },
  ],
}));

const mockMutateTriage = jest.fn();
const mockGetMyLatest = jest.fn();
jest.mock("@/api/triage.service", () => ({
  triageService: {
    getMyLatest: () => mockGetMyLatest(),
  },
}));

jest.mock("@/hooks/useApiQueries", () => ({
  usePsychometricForm: () => ({
    data: { code: "PHQ9", version: 1, questions: mockQuestions },
    isFetching: false,
    refetch: jest.fn(),
  }),
  useSubmitTriage: () => ({
    mutate: mockMutateTriage,
    isPending: false,
  }),
  useStartDiditVerification: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useMyVerificationStatus: () => ({ data: { status: "APPROVED" }, refetch: jest.fn() }),
  usePatientProfile: () => ({
    data: { id: "pat-1", userId: "user-1", status: "ACTIVE" },
    refetch: jest.fn(),
  }),
}));

import { useTriageForm } from "@/features/triage/useTriageForm";
import {
  clearLoadedDrafts,
  EMPTY_DIAGNOSIS_DRAFT,
  loadPersistedDiagnosisDraft,
  persistDiagnosisDraft,
} from "@/utils/diagnosis-draft";
import { ClinicalDecisionView } from "@/components/practitioner/diagnosis/ClinicalDecisionView";
import { CarePlanEditorView } from "@/components/practitioner/diagnosis/CarePlanEditorView";

beforeEach(async () => {
  mockStorage.clear();
  mockBackCallbacks.length = 0;
  mockGetMyLatest.mockResolvedValue(null);
  await clearLoadedDrafts();
  jest.clearAllMocks();
});

describe("Item 6 (P1): Triage Recovery & Clinical Sub-Editor Draft Persistence", () => {
  it("persists submitAttempt idempotency key across force-stop, blocks physical back while submitting, and deduplicates if server already recorded attempt", async () => {
    // 1. Mount triage form, fill all 9 answers, reach review step
    const { result, unmount } = renderHook(() => useTriageForm({ emergency: false }));
    await waitFor(() => expect(result.current.formReady).toBe(true));

    await act(async () => {
      result.current.handleStartQuestions();
      for (const q of mockQuestions) {
        result.current.handleSelectOption(q.id, "Beberapa hari");
      }
      result.current.setCurrentStep(result.current.reviewStepNumber);
    });

    // Defer triage mutation response to simulate in-flight force-stop
    mockMutateTriage.mockImplementationOnce(() => {});
    await act(async () => {
      await result.current.handleSubmitTriage();
    });

    expect(mockMutateTriage).toHaveBeenCalledTimes(1);
    const firstIdempotencyKey = mockMutateTriage.mock.calls[0][0].idempotencyKey;
    expect(firstIdempotencyKey).toBeTruthy();

    // Pressing physical Back while submit is in flight must be blocked (must NOT move step backwards)
    const stepBeforeBack = result.current.currentStep;
    await act(async () => {
      const handled = mockBackCallbacks[mockBackCallbacks.length - 1]?.();
      expect(handled).toBe(true);
    });
    expect(result.current.currentStep).toBe(stepBeforeBack);
    expect(result.current.exitModalOpen).toBe(false);

    // 2. Simulate force-stop: unmount without finishing HTTP call
    unmount();

    // Re-mount cleanly: server has NOT created triage yet -> retrying must reuse exact SAME idempotencyKey
    const secondHook = renderHook(() => useTriageForm({ emergency: false }));
    await waitFor(() => expect(secondHook.result.current.currentStep).toBe(secondHook.result.current.reviewStepNumber));

    mockMutateTriage.mockImplementationOnce((_payload, opts) => {
      opts.onSettled?.();
    });
    await act(async () => {
      await secondHook.result.current.handleSubmitTriage();
    });
    expect(mockMutateTriage).toHaveBeenCalledTimes(2);
    expect(mockMutateTriage.mock.calls[1][0].idempotencyKey).toBe(firstIdempotencyKey);
    secondHook.unmount();

    // 3. Re-mount cleanly when server ALREADY accepted the previous attempt (triage created >= attempt timestamp)
    mockGetMyLatest.mockResolvedValue({
      id: "triage-srv-99",
      patientId: "pat-1",
      createdAt: new Date(Date.now() + 1000).toISOString(),
    });
    const thirdHook = renderHook(() => useTriageForm({ emergency: false }));
    await waitFor(() => expect(thirdHook.result.current.currentStep).toBe(thirdHook.result.current.reviewStepNumber));
    await act(async () => {
      await thirdHook.result.current.handleSubmitTriage();
    });
    // Must recover existing server triage without double-submitting POST /triage
    expect(mockMutateTriage).toHaveBeenCalledTimes(2);
    expect(thirdHook.result.current.submittedTriageId).toBe("triage-srv-99");
  });

  it("persists and recovers unsaved ClinicalDecisionView & CarePlanEditorView edits across force-stop before pressing Simpan", async () => {
    const onDecisionDraft = jest.fn(async (pending) => {
      await persistDiagnosisDraft("prac-1.cons-1", {
        ...EMPTY_DIAGNOSIS_DRAFT,
        pendingClinicalDecision: pending,
      });
    });

    const decisionView = render(
      <ClinicalDecisionView
        permittedDocument="referral"
        initialDiagnosis=""
        onSave={jest.fn()}
        onCancel={jest.fn()}
        onDraftChange={onDecisionDraft}
      />,
    );

    fireEvent.changeText(
      decisionView.getByPlaceholderText("Tulis asesmen klinis dan temuan sesi"),
      "Asesmen sementara sebelum disimpan",
    );
    fireEvent.press(decisionView.getByLabelText("Rujukan ke profesional lain"));

    await waitFor(() =>
      expect(onDecisionDraft).toHaveBeenLastCalledWith(
        expect.objectContaining({
          diagnosis: "Asesmen sementara sebelum disimpan",
          prescriptionOption: "referral",
        }),
      ),
    );
    decisionView.unmount();

    // Snapshot secureStorage (survives force-stop while in-memory diagnosisDraftStore is cleared)
    const persistedJson = mockStorage.get("seraphany.diagnosis_draft.prac-1.cons-1");
    expect(persistedJson).toBeTruthy();
    await clearLoadedDrafts();
    mockStorage.set("seraphany.diagnosis_draft.prac-1.cons-1", persistedJson!);
    const recovered = await loadPersistedDiagnosisDraft("prac-1.cons-1");
    expect(recovered?.pendingClinicalDecision?.diagnosis).toBe("Asesmen sementara sebelum disimpan");
    expect(recovered?.pendingClinicalDecision?.prescriptionOption).toBe("referral");

    // CarePlanEditorView also emits pending task draft before Simpan
    const onPlanDraft = jest.fn();
    const planView = render(
      <CarePlanEditorView
        initialTasks={[]}
        initialValidUntil=""
        onSavePlan={jest.fn()}
        onCancel={jest.fn()}
        onDraftChange={onPlanDraft}
      />,
    );
    expect(planView.getByText("Rencana perawatan")).toBeTruthy();
    expect(planView.getByText("Berlaku sampai")).toBeTruthy();
    expect(planView.getByText("Simpan Rencana")).toBeTruthy();
    expect(planView.queryByText(/Pasien melihatnya sebagai daftar tugas/)).toBeNull();
    fireEvent.changeText(planView.getByLabelText("Nama tugas"), "Latihan napas");
    await waitFor(() =>
      expect(onPlanDraft).toHaveBeenLastCalledWith(
        expect.objectContaining({
          pendingTitle: "Latihan napas",
        }),
      ),
    );
  });
});
