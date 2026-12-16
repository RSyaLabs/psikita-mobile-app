import React from "react";
import { BackHandler } from "react-native";
import { render, fireEvent, waitFor, act } from "@testing-library/react-native";

const mockStorageMap = new Map<string, string>();
let mockBlockNextSet = false;
let mockResolveBlockedSet: (() => void) | null = null;

const mockSetItem = jest.fn(async (k: string, v: string) => {
  if (mockBlockNextSet) {
    mockBlockNextSet = false;
    await new Promise<void>((resolve) => {
      mockResolveBlockedSet = resolve;
    });
  }
  mockStorageMap.set(k, v);
});
const mockGetItem = jest.fn(async (k: string) => mockStorageMap.get(k) ?? null);
const mockRemoveItem = jest.fn(async (k: string) => {
  mockStorageMap.delete(k);
});

jest.mock("@/utils/storage", () => ({
  secureStorage: {
    getItem: (k: string) => mockGetItem(k),
    setItem: (k: string, v: string) => mockSetItem(k, v),
    removeItem: (k: string) => mockRemoveItem(k),
  },
}));

const mockDefaultUser = { id: "patient-A", role: "patient", email: "a@example.test", isActive: true as const };
let mockCurrentUser: typeof mockDefaultUser | null = mockDefaultUser;
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: mockCurrentUser }),
}));

const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: (cb: () => void | (() => void)) => {
    const React = require("react");
    React.useEffect(() => cb(), [cb]);
  },
}));

const mockMutateAsync = jest.fn();
let mockCurrentVersion = 1;
jest.mock("@/hooks/queries/psychometrics", () => ({
  usePsychometricInstruments: () => ({
    isLoading: false,
    data: [{ code: "PHQ9", title: "Skrining Suasana Hati", version: mockCurrentVersion, questionCount: 2 }],
    refetch: jest.fn(),
  }),
  usePsychometricForm: (code?: string) => ({
    isLoading: false,
    data: code
      ? {
          code: "PHQ9",
          title: "Skrining Suasana Hati",
          version: mockCurrentVersion,
          questions: [
            {
              id: "q1",
              questionText: "Kurang bersemangat?",
              options: [
                { label: "Tidak sama sekali", value: 0 },
                { label: "Beberapa hari", value: 1 },
              ],
            },
            {
              id: "q2",
              questionText: "Sulit tidur?",
              options: [
                { label: "Tidak sama sekali", value: 0 },
                { label: "Beberapa hari", value: 1 },
              ],
            },
          ],
        }
      : undefined,
  }),
  useMyAssessments: () => ({ isLoading: false, data: [], refetch: jest.fn() }),
  useSubmitPatientAssessment: () => ({ isPending: false, mutateAsync: mockMutateAsync }),
}));

import SelfScreeningScreen from "../../app/(patient)/patient/self-screening";

beforeEach(() => {
  mockStorageMap.clear();
  mockBlockNextSet = false;
  mockResolveBlockedSet = null;
  mockCurrentVersion = 1;
  mockCurrentUser = { id: "patient-A", role: "patient", email: "a@example.test", isActive: true };
  jest.clearAllMocks();
});

describe("Item 1 (P0): Self-Screening Draft Isolation Across Accounts", () => {
  it("ignores and deletes legacy ownerless draft keys without user/version scope", async () => {
    mockStorageMap.set("seraphany.screening_draft.PHQ9", JSON.stringify({ q1: 1 }));
    const view = render(<SelfScreeningScreen />);
    fireEvent.press(view.getByLabelText("Mulai Skrining Suasana Hati"));
    await view.findByText("Kurang bersemangat?");

    await waitFor(() => {
      expect(mockRemoveItem).toHaveBeenCalledWith("seraphany.screening_draft.PHQ9");
    });
    expect(mockStorageMap.has("seraphany.screening_draft.PHQ9")).toBe(false);
    const opt = view.getByLabelText("Beberapa hari");
    expect(opt.props.accessibilityState?.checked).not.toBe(true);
  });

  it("isolates drafts between account A and account B and blocks stale async writes after logout", async () => {
    const viewA = render(<SelfScreeningScreen />);
    fireEvent.press(viewA.getByLabelText("Mulai Skrining Suasana Hati"));
    await viewA.findByText("Kurang bersemangat?");

    mockBlockNextSet = true;
    fireEvent.press(viewA.getByLabelText("Beberapa hari"));

    const { clearScreeningDrafts } = require("@/features/screening/screeningDraft");
    await act(async () => {
      await clearScreeningDrafts();
    });
    mockCurrentUser = { id: "patient-B", role: "patient", email: "b@example.test", isActive: true };
    viewA.unmount();

    if (mockResolveBlockedSet) {
      await act(async () => {
        mockResolveBlockedSet?.();
      });
    }

    const viewB = render(<SelfScreeningScreen />);
    fireEvent.press(viewB.getByLabelText("Mulai Skrining Suasana Hati"));
    await viewB.findByText("Kurang bersemangat?");
    expect(viewB.getByLabelText("Beberapa hari").props.accessibilityState?.checked).not.toBe(true);
    viewB.unmount();

    // Version change also isolates drafts for the same user
    mockCurrentVersion = 2;
    mockStorageMap.set("seraphany.screening_draft.patient-A.PHQ9.v1", JSON.stringify({ q1: 1 }));
    mockCurrentUser = { id: "patient-A", role: "patient", email: "a@example.test", isActive: true };
    const viewA2 = render(<SelfScreeningScreen />);
    fireEvent.press(viewA2.getByLabelText("Mulai Skrining Suasana Hati"));
    await viewA2.findByText("Kurang bersemangat?");
    expect(viewA2.getByLabelText("Beberapa hari").props.accessibilityState?.checked).not.toBe(true);
  });

  it("recovers account A partial draft after force-stop before logout", async () => {
    const view1 = render(<SelfScreeningScreen />);
    fireEvent.press(view1.getByLabelText("Mulai Skrining Suasana Hati"));
    await view1.findByText("Kurang bersemangat?");
    fireEvent.press(view1.getByLabelText("Beberapa hari"));
    await waitFor(() => expect(mockSetItem).toHaveBeenCalled());
    view1.unmount();

    const view2 = render(<SelfScreeningScreen />);
    fireEvent.press(view2.getByLabelText("Mulai Skrining Suasana Hati"));
    await view2.findByText("Kurang bersemangat?");
    await waitFor(() => {
      expect(view2.getByLabelText("Beberapa hari").props.accessibilityState?.checked).toBe(true);
    });
  });

  it("navigates back from question to catalog and from catalog to dashboard on physical back", async () => {
    const backListeners: Array<() => boolean | null | undefined> = [];
    const spy = jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, cb) => {
      backListeners.push(cb);
      return {
        remove: () => {
          const idx = backListeners.indexOf(cb);
          if (idx >= 0) backListeners.splice(idx, 1);
        },
      };
    });

    const view = render(<SelfScreeningScreen />);
    fireEvent.press(view.getByLabelText("Mulai Skrining Suasana Hati"));
    await view.findByText("Kurang bersemangat?");

    // Press Back while on question -> returns to catalog
    act(() => {
      backListeners[backListeners.length - 1]?.();
    });
    await view.findByLabelText("Mulai Skrining Suasana Hati");
    expect(mockBack).not.toHaveBeenCalled();

    // Press Back while on catalog -> returns safely to dashboard
    act(() => {
      backListeners[backListeners.length - 1]?.();
    });
    expect(mockBack).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("submits completed screening and removes user-scoped draft", async () => {
    mockMutateAsync.mockResolvedValue({
      id: "assess-1",
      typeCode: "PHQ9",
      status: "COMPLETED",
      createdAt: "2026-12-16T00:00:00.000Z",
      result: { totalScore: 2, severity: { label: "Ringan", description: "Pantau berkala." } },
    });

    const view = render(<SelfScreeningScreen />);
    fireEvent.press(view.getByLabelText("Mulai Skrining Suasana Hati"));
    await view.findByText("Kurang bersemangat?");

    fireEvent.press(view.getByLabelText("Beberapa hari"));
    fireEvent.press(view.getByText("Lanjut"));
    await view.findByText("Sulit tidur?");
    fireEvent.press(view.getByLabelText("Beberapa hari"));
    fireEvent.press(view.getByText("Selesai"));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        typeCode: "PHQ9",
        version: 1,
        answers: { q1: 1, q2: 1 },
      });
    });
    await waitFor(() => {
      expect(mockRemoveItem).toHaveBeenCalledWith("seraphany.screening_draft.patient-A.PHQ9.v1");
    });
    await view.findByText("Ringan");
  });
});
