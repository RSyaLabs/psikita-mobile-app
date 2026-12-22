import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
jest.mock("@/hooks/queries/triage", () => ({ useConsultationTriageHistory: () => ({ data: [] }) }));
const mockProfile = { id: "doc", userId: "qa", verificationStatus: "VERIFIED", type: "PSYCHOLOGIST" };
jest.mock("@/hooks/queries/practitioner", () => ({ usePractitionerProfile: () => ({ data: mockProfile }) }));
import { Alert, Keyboard } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import DiagnosisScreen from "../app/(practitioner)/practitioner/diagnosis";
import { diagnosisDraftStore, EMPTY_DIAGNOSIS_DRAFT } from "../src/utils/diagnosis-draft";
import { mockRouter } from "../jest.setup";

jest.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "qa" } }) }));
const mockConsultationId = "consultation-qa";
const mockSession = {
  refetch: async () => ({ data: mockSession.data, isError: false }),
  data: { id: mockConsultationId, patientId: "patient", practitionerId: "doc", status: "FINISHED", resultStatus: "PENDING_RESULT" },
  context: { consultationId: mockConsultationId, patientId: "patient", practitionerId: "doc", status: "FINISHED" },
};
const mockNotes = { data: [], refetch: jest.fn() };
const mockCarePlan = { data: null, refetch: jest.fn(async () => ({ data: null })) };
const mockCreatePlan = jest.fn();
const mockCreateSoap = jest.fn();
const mockFinalize = jest.fn();
const mockCreateDiagnosis = jest.fn().mockImplementation(async ({ consultationId, dto }) => ({
  id: "diagnosis-qa", consultationId, ...dto,
}));
const mockSubmit = jest.fn().mockResolvedValue({ ...mockSession.data, resultStatus: "RESULT_SUBMITTED" });

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ consultationId: mockConsultationId }),
  useFocusEffect: () => {},
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: require("react-native").View,
}));

jest.mock("@/hooks/useApiQueries", () => ({
  useActiveConsultation: () => mockSession,
  useConsultationDiagnosis: () => ({}),
  useConsultationNotes: () => mockNotes,
  useUpdateSoapNote: () => ({ mutateAsync: jest.fn() }),
  useCreateSoapNote: () => ({ mutateAsync: mockCreateSoap }),
  useFinalizeNote: () => ({ mutateAsync: mockFinalize }),
  useCreateDiagnosis: () => ({ mutateAsync: mockCreateDiagnosis }),
  useFinishConsultation: () => ({}),
  useSubmitConsultationResult: () => ({ mutateAsync: mockSubmit }),
  useCdssPatientAlerts: () => ({ isSuccess: true, data: [], refetch: async () => ({ isSuccess: true, data: [] }) }),
  useDiagnosisCodes: () => ({}),
  useCarePlan: () => mockCarePlan,
  useCreateCarePlan: () => ({ mutateAsync: mockCreatePlan }),
  usePatient: () => ({}),
}));

it("refreshes history after a lost response only when the server confirms publication", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const note = {
    id: "note-qa", consultationId: mockConsultationId, status: "COMPLETED", version: 2,
    contentType: "soap", soap: { subjective: "Keluhan uji", objective: "Observasi uji",
      assessment: "Evaluasi klinis", plan: "Catat pola tidur setiap hari." },
  };
  mockNotes.refetch.mockResolvedValueOnce({ data: [note] });
  mockSubmit.mockRejectedValueOnce(new Error("HTTP 500"));
  const reload = jest.spyOn(mockSession, "refetch").mockResolvedValueOnce({ data: mockSession.data, isError: false })
    .mockResolvedValueOnce({ data: { ...mockSession.data, resultStatus: "RESULT_SUBMITTED" }, isError: false });
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  const key = ["consultations", "list"];
  client.setQueryData(key, []);
  diagnosisDraftStore.set("qa." + mockConsultationId, {
    ...EMPTY_DIAGNOSIS_DRAFT,
    followUp: { required: false, reason: "", days: "" },
    advice: "Catat pola tidur setiap hari.",
    subjective: "Keluhan uji", objective: "Observasi uji",
    diagnosis: "Evaluasi klinis",
  });

  try {
    render(<QueryClientProvider client={client}><DiagnosisScreen /></QueryClientProvider>);
    fireEvent.press(screen.getByText("Kirim Hasil"));
    await waitFor(() => expect(client.getQueryState(key)?.isInvalidated).toBe(true));
    expect(mockSubmit).toHaveBeenCalledTimes(1);
    expect(mockFinalize).not.toHaveBeenCalled();
    expect(mockCreateSoap).not.toHaveBeenCalled();
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
  } finally {
    reload.mockRestore();
    alert.mockRestore();
    jest.clearAllMocks();
  }
});

it("blocks publication after a SOAP finalization failure and retries the same note", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const note = {
    id: "note-qa", consultationId: mockConsultationId, status: "DRAFT", version: 1,
    contentType: "soap", soap: { subjective: "Keluhan uji", objective: "Observasi uji",
      assessment: "Evaluasi klinis", plan: "Catat pola tidur setiap hari." },
  };
  mockNotes.refetch.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [note] });
  mockCreateSoap.mockResolvedValue(note);
  mockFinalize.mockRejectedValueOnce(new Error("HTTP 500 /note/finalize"));
  mockFinalize.mockResolvedValueOnce({ ...note, status: "COMPLETED", version: 2 });
  diagnosisDraftStore.set("qa." + mockConsultationId, {
    ...EMPTY_DIAGNOSIS_DRAFT,
    followUp: { required: false, reason: "", days: "" },
    advice: "Catat pola tidur setiap hari.",
    subjective: "Keluhan uji", objective: "Observasi uji",
    diagnosis: "Evaluasi klinis",
  });

  try {
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } })}><DiagnosisScreen /></QueryClientProvider>);
    fireEvent.press(screen.getByText("Kirim Hasil"));
    await waitFor(() => expect(alert).toHaveBeenCalledWith(
      "Hasil belum terkirim",
      "Catatan klinis belum bisa difinalkan. Isian Anda tetap tersedia. Silakan coba lagi.",
    ));
    expect(mockCreateDiagnosis).not.toHaveBeenCalled();
    expect(mockSubmit).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue("Catat pola tidur setiap hari.")).toBeTruthy();

    fireEvent.press(screen.getByText("Kirim Hasil"));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/practitioner/chat", params: { view: "lobby", filter: "completed" },
    }));
    expect(mockCreateSoap).toHaveBeenCalledTimes(1);
    expect(mockFinalize.mock.calls).toEqual([[{ noteId: "note-qa", version: 1 }], [{ noteId: "note-qa", version: 1 }]]);
    expect(mockSubmit).toHaveBeenCalledTimes(1);
    expect(mockCreateDiagnosis.mock.calls[0][0].dto).not.toHaveProperty("clinicalNotes");
    expect(mockSubmit.mock.calls[0][0].dto.patientFacingAdvice).toBe("Catat pola tidur setiap hari.");
  } finally {
    alert.mockRestore();
    diagnosisDraftStore.delete("qa." + mockConsultationId);
  }
});

describe("regresi video QA pada formulir hasil sesi", () => {
  const key = "qa." + mockConsultationId;
  const open = () => render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } })}>
      <DiagnosisScreen />
    </QueryClientProvider>,
  );
  const adviceField = /Tulis saran yang akan dibaca pasien/;
  const storage = jest.requireMock("expo-secure-store");
  beforeEach(() => {
    diagnosisDraftStore.delete(key);
    jest.clearAllMocks();
  });
  afterEach(() => {
    diagnosisDraftStore.delete(key);
  });

  it.each([{ verificationStatus: "PENDING" }, { userId: "different-owner" }])(
    "keeps care plans read-only without confirmed authority %j",
    async (override) => {
      const previous = { ...mockProfile };
      Object.assign(mockProfile, override);
      try {
        open();
        await screen.findByPlaceholderText(adviceField);
        expect(screen.queryByLabelText("Buka editor rencana perawatan")).toBeNull();
        expect(mockCreatePlan).not.toHaveBeenCalled();
      } finally {
        Object.assign(mockProfile, previous);
      }
    },
  );

  it("publishes a psychiatrist's advice without creating a legacy draft care plan", async () => {
    mockProfile.type = "PSYCHIATRIST";
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    const soap = {
      subjective: "Keluhan uji", objective: "Observasi uji",
      assessment: "Evaluasi klinis", plan: "Catat pola tidur setiap hari.",
    };
    diagnosisDraftStore.set(key, {
      ...EMPTY_DIAGNOSIS_DRAFT,
      followUp: { required: false, reason: "", days: "" },
      advice: soap.plan, subjective: soap.subjective, objective: soap.objective,
      diagnosis: soap.assessment,
      carePlanTasks: [{ id: "old", title: "Tugas lama", frequency: "Harian" }],
      carePlanValidUntil: "2099-01-01",
    });
    mockNotes.refetch.mockResolvedValueOnce({ data: [{
      id: "note-qa", consultationId: mockConsultationId, status: "COMPLETED",
      version: 2, contentType: "soap", soap,
    }] });
    try {
      open();
      await screen.findByDisplayValue(soap.plan);
      expect(screen.queryByLabelText("Buka editor rencana perawatan")).toBeNull();
      expect(screen.queryByText("Tugas lama")).toBeNull();
      expect(screen.getByText(/Draf rencana perawatan lama/)).toBeTruthy();
      fireEvent.press(screen.getByText("Kirim Hasil"));
      await waitFor(() => expect(mockSubmit).toHaveBeenCalledTimes(1));
      expect(mockCarePlan.refetch).not.toHaveBeenCalled();
      expect(mockCreatePlan).not.toHaveBeenCalled();
    } finally {
      mockProfile.type = "PSYCHOLOGIST";
      alert.mockRestore();
    }
  });

  it("keeps advice and follow-up through both editors and a fresh read from device storage", async () => {
    const form = open();
    const dismissKeyboard = jest.spyOn(Keyboard, "dismiss");
    const advice = "Saran khusus untuk pasien QA.";
    fireEvent.changeText(await screen.findByPlaceholderText(adviceField), advice);
    fireEvent.press(screen.getByLabelText("Ya"));
    fireEvent.press(screen.getByLabelText("60 menit"));
    fireEvent.changeText(screen.getByLabelText("Masa berlaku dalam hari"), "14");
    const checkAdvice = () => {
      expect(screen.getByDisplayValue(advice)).toBeTruthy();
      expect(screen.getByLabelText("60 menit").props.accessibilityState.selected).toBe(true);
      expect(screen.getByDisplayValue("14")).toBeTruthy();
    };
    fireEvent.press(screen.getByLabelText("Isi diagnosis"));
    fireEvent.changeText(screen.getByPlaceholderText("Tulis asesmen klinis dan temuan sesi"), "Evaluasi sesi QA");
    fireEvent.press(screen.getByText("Simpan"));
    checkAdvice();
    fireEvent.press(screen.getByLabelText("Buka editor rencana perawatan"));
    expect(dismissKeyboard).toHaveBeenCalledTimes(2);
    dismissKeyboard.mockRestore();
    fireEvent.changeText(screen.getByPlaceholderText(/Nama tugas/), "Catatan harian");
    fireEvent.changeText(screen.getByPlaceholderText(/Frekuensi/), "Setiap malam");
    fireEvent.changeText(screen.getByPlaceholderText(/30 hari ke depan/), "14 hari ke depan");
    fireEvent.press(screen.getByText("Simpan Rencana"));
    checkAdvice();
    await waitFor(() => expect(storage.setItemAsync).toHaveBeenLastCalledWith(
      expect.stringContaining(key), expect.stringContaining("Setiap malam"),
    ));
    const saved = storage.setItemAsync.mock.calls.at(-1)[1];
    form.unmount();
    diagnosisDraftStore.delete(key);
    storage.getItemAsync.mockResolvedValueOnce(saved);
    open();
    await screen.findByDisplayValue(advice);
    checkAdvice();
    expect(screen.getByText("Evaluasi sesi QA")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("Buka editor rencana perawatan"));
    expect(screen.getByText("Catatan harian")).toBeTruthy();
    expect(screen.getByDisplayValue(/^\d{4}-\d{2}-\d{2}$/)).toBeTruthy();
    expect(saved).not.toContain("14 hari ke depan");
    expect(mockSubmit).not.toHaveBeenCalled();
  });

  it("blocks empty autosave on read failure and restores the draft on retry", async () => {
    storage.getItemAsync.mockResolvedValueOnce("{").mockResolvedValueOnce(JSON.stringify({
      ...EMPTY_DIAGNOSIS_DRAFT, advice: "Saran yang tersimpan",
    }));
    open();
    await screen.findByText("Draf belum bisa dibuka");
    expect(screen.queryByPlaceholderText(adviceField)).toBeNull();
    expect(storage.setItemAsync).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText("Coba lagi"));
    expect(await screen.findByDisplayValue("Saran yang tersimpan")).toBeTruthy();
  });
});

describe("status hasil resmi Core", () => {
  const key = "qa." + mockConsultationId;
  const initial = mockSession.data;
  function open(status: string, resultStatus?: string) {
    mockSession.data = { ...initial, status, resultStatus, note: "Catatan internal",
      patientFacingAdvice: "Saran terbit dari server" } as typeof initial;
    return render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } })}>
        <DiagnosisScreen />
      </QueryClientProvider>,
    );
  }
  beforeEach(() => {
    jest.clearAllMocks();
    diagnosisDraftStore.set(key, { ...EMPTY_DIAGNOSIS_DRAFT, advice: "Saran draf yang belum dikirim" });
  });
  afterEach(() => {
    mockSession.data = initial;
    diagnosisDraftStore.delete(key);
  });
  it("opens published results read-only even when a local draft remains", async () => {
    open("FINISHED", "RESULT_SUBMITTED");
    expect(await screen.findByText("Detail hasil sesi")).toBeTruthy();
    expect(screen.getByText("Saran terbit dari server")).toBeTruthy();
    expect(screen.queryByText("Kirim Hasil")).toBeNull();
    expect(screen.queryByText("Saran draf yang belum dikirim")).toBeNull();
    expect(screen.queryByLabelText("Isi diagnosis")).toBeNull();
    expect(mockSubmit).not.toHaveBeenCalled();
  });
  it.each([
    ["FINISHED", undefined], ["FINISHED", "UNKNOWN"], ["WAITING", undefined], ["CANCELLED", undefined],
  ])("blocks the editor when status is %s / %s", async (status, resultStatus) => {
    open(status, resultStatus);
    expect(screen.queryByText("Kirim Hasil")).toBeNull();
    expect(screen.queryByText("Detail hasil sesi")).toBeNull();
    expect(screen.queryByDisplayValue("Saran draf yang belum dikirim")).toBeNull();
    expect(screen.getByText("Coba lagi")).toBeTruthy();
    expect(mockSubmit).not.toHaveBeenCalled();
  });
});

it("locks finalized advice after diagnosis fails and retries with the same SOAP", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const soap = {
    subjective: "Keluhan A", objective: "Observasi B",
    assessment: "Evaluasi C", plan: "Tulis jurnal setiap hari.",
  };
  const draft = { id: "note-retry", consultationId: mockConsultationId, status: "DRAFT", version: 1, soap };
  const final = { ...draft, status: "COMPLETED", version: 2 };
  mockNotes.refetch.mockResolvedValueOnce({ data: [] }).mockResolvedValueOnce({ data: [final] });
  mockCreateSoap.mockResolvedValueOnce(draft);
  mockFinalize.mockResolvedValueOnce(final);
  mockCreateDiagnosis.mockRejectedValueOnce(new Error("failure"));
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  diagnosisDraftStore.set("qa." + mockConsultationId, {
    ...EMPTY_DIAGNOSIS_DRAFT, subjective: soap.subjective, objective: soap.objective,
    diagnosis: soap.assessment, advice: soap.plan,
    followUp: { required: false, reason: "", days: "" },
  });
  try {
    render(<QueryClientProvider client={client}><DiagnosisScreen /></QueryClientProvider>);
    fireEvent.press(await screen.findByText("Kirim Hasil"));
    await screen.findByText("Catatan dan saran sudah final.");
    expect(screen.queryByPlaceholderText(/Tulis saran yang akan dibaca pasien/)).toBeNull();
    fireEvent.press(screen.getByText("Kirim Hasil"));
    await waitFor(() => expect(mockSubmit).toHaveBeenCalledTimes(1));
    expect(mockFinalize).toHaveBeenCalledTimes(1);
    expect(mockCreateSoap).toHaveBeenCalledTimes(1);
  } finally {
    alert.mockRestore();
    jest.clearAllMocks();
  }
});

it("replaces a conflicting local plan only after confirmation and keeps the remote plan unchanged", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const plan = {
    id: "plan", consultationId: mockConsultationId, goals: ["Jurnal"],
    interventions: [{ title: "Jurnal", description: "Setiap pagi" }],
    targetReviewDate: "2020-01-01T00:00:00Z",
  };
  Object.assign(mockCarePlan, { data: plan });
  const key = "qa." + mockConsultationId;
  diagnosisDraftStore.set(key, {
    ...EMPTY_DIAGNOSIS_DRAFT,
    carePlanTasks: [{ id: "local", title: "Jalan", frequency: "Malam" }],
    carePlanValidUntil: "2030-01-01",
  });
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  try {
    render(<QueryClientProvider client={client}><DiagnosisScreen /></QueryClientProvider>);
    fireEvent.press(await screen.findByText("Gunakan rencana tersimpan"));
    expect(diagnosisDraftStore.get(key)?.carePlanTasks[0].title).toBe("Jalan");
    act(() => { alert.mock.calls.at(-1)?.[2]?.[1].onPress?.(); });
    await waitFor(() => expect(diagnosisDraftStore.get(key)?.carePlanTasks[0].title).toBe("Jurnal"));
    expect(diagnosisDraftStore.get(key)?.carePlanValidUntil).toBe(plan.targetReviewDate);
    expect(mockCreatePlan).not.toHaveBeenCalled();
  } finally {
    mockCarePlan.data = null;
    alert.mockRestore();
    jest.clearAllMocks();
  }
});
