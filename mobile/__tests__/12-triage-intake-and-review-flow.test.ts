import { act, renderHook } from "@testing-library/react-native";
import { useTriageForm } from "@/features/triage/useTriageForm";

const mockSubmit = jest.fn();
const mockToast = jest.fn();
const questions = () => Array.from({ length: 9 }, (_, i) => ({
  id: "q" + (i + 1), questionText: "Pertanyaan " + (i + 1), orderIndex: i + 1,
  options: [0, 1, 2, 3].map(value => ({ value, label: "Pilihan " + value })),
}));
let mockForm = { version: 2, questions: questions() };
jest.mock("@/components/ui", () => ({ useToast: () => ({ show: mockToast }) }));
jest.mock("@/hooks/useApiQueries", () => ({
  usePsychometricForm: () => ({ data: mockForm }),
  useSubmitTriage: () => ({ mutate: mockSubmit }),
  useStartDiditVerification: () => ({}),
  useMyVerificationStatus: () => ({ data: { status: "VERIFIED" } }),
  usePatientProfile: () => ({ data: { id: "patient" } }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockForm = { version: 2, questions: questions() };
});
function form() {
  return renderHook(() => useTriageForm({ emergency: false })).result;
}
function complete() {
  const result = form();
  act(() => mockForm.questions.forEach(q => result.current.handleSelectOption(q.id, "Pilihan 0")));
  act(() => {
    result.current.handleSubmitTriage();
    result.current.handleSubmitTriage();
  });
  return result;
}
it("uses server ordering and returns to the first unanswered question", () => {
  mockForm.questions.reverse();
  const result = form();
  act(() => result.current.handleSelectOption("q1", "Pilihan 0"));
  act(() => result.current.handleSubmitTriage());
  expect(result.current.currentQuestion?.id).toBe("q2");
  expect(mockSubmit).not.toHaveBeenCalled();
});
it.each(["missing", "duplicate", "blank", "ambiguous", "inconsistent"])("blocks %s form data", issue => {
  const q = mockForm.questions;
  if (issue === "missing") q.pop();
  if (issue === "duplicate") q[1].id = q[0].id;
  if (issue === "blank") q[1].id = " ";
  if (issue === "ambiguous") q.forEach(item => { item.options[1].label = "Pilihan 0"; });
  if (issue === "inconsistent") q[2].options.pop();
  expect(complete().current.formReady).toBeFalsy();
  expect(mockSubmit).not.toHaveBeenCalled();
});
it("sends only the selected answers once and retains the confirmed triage", () => {
  const result = complete();
  expect(mockSubmit).toHaveBeenCalledTimes(1);
  const [input, callbacks] = mockSubmit.mock.calls[0];
  expect(input.dto).toEqual({
    assessmentType: "SELF_ASSESSMENT", questionnaireType: "PHQ_9",
    answers: Object.fromEntries(questions().map(q => [q.id, 0])),
  });
  act(() => {
    callbacks.onSuccess({ id: "new", patientId: "patient" });
    callbacks.onSettled();
  });
  expect(result.current.submittedTriageId).toBe("new");
  act(() => result.current.handleSubmitTriage());
  expect(mockSubmit).toHaveBeenCalledTimes(1);
});
it("retries with the same key only while answers stay unchanged", () => {
  const result = complete();
  act(() => mockSubmit.mock.calls[0][1].onSettled());
  act(() => result.current.handleSubmitTriage());
  act(() => mockSubmit.mock.calls[1][1].onSettled());
  act(() => result.current.handleSelectOption("q1", "Pilihan 1"));
  act(() => result.current.handleSubmitTriage());
  const keys = mockSubmit.mock.calls.map(([input]) => input.idempotencyKey);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).toBeTruthy();
  expect(keys[2]).not.toBe(keys[0]);
});
it("rejects confirmation for another patient", () => {
  const result = complete();
  act(() => mockSubmit.mock.calls[0][1].onSuccess({ id: "other", patientId: "other" }));
  expect(result.current.submittedTriageId).toBeUndefined();
  expect(mockToast).toHaveBeenCalled();
});
