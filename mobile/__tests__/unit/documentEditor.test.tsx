import React, { useState } from "react";
import { Alert } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { DocumentEditor } from "@/features/session-results/DocumentEditor";
import { blankLine, newDocumentDraft } from "@/features/session-results/documentDraft";
import { ApiError } from "@/api/response";

const mockSearch = jest.fn();
const mockFind = jest.fn();
const mockIssue = jest.fn();
const refresh = jest.fn();
jest.mock("@/features/session-results/documents", () => ({
  searchCatalog: (...args: unknown[]) => mockSearch(...args),
  findDocument: (...args: unknown[]) => mockFind(...args),
  issueDocument: (...args: unknown[]) => mockIssue(...args),
}));
const scope = { kind: "prescription", consultationId: "session", practitionerId: "doc", patientId: "patient" } as const;
const medicationId = "6a59bd6a-fcaf-4f9f-8b26-0932c51f12bf";
const line = { ...blankLine, medicine: { id: medicationId, name: "Item QA" },
  dosage: "QA", frequency: "QA", duration: "QA", refill: "0" };

function Editor({ refill = "0" }: { refill?: string }) {
  const [draft, set] = useState({ ...newDocumentDraft("prescription"), items: [{ ...line, refill }] });
  return <DocumentEditor scope={scope} draft={draft} onChange={set} patient="Pasien QA" refresh={refresh} />;
}
function open(refill?: string) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <Editor refill={refill} />
  </QueryClientProvider>);
  fireEvent.press(screen.getByText("Tinjau sebelum mengirim"));
}
function confirm() {
  const submit = jest.mocked(Alert.alert).mock.calls[0][2]?.[1].onPress;
  expect(submit).toBeDefined();
  act(() => { submit?.(); submit?.(); });
}
beforeEach(() => {
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  mockFind.mockReset().mockResolvedValue(null);
  mockIssue.mockReset().mockResolvedValue({ id: "issued", status: "ACTIVE" });
  refresh.mockReset().mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

it("requires confirmation and sends the reviewed items once", async () => {
  open();
  expect(mockIssue).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledWith("Terbitkan resep?", expect.stringContaining("Item QA"), expect.any(Array));
  confirm();
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  expect(mockIssue).toHaveBeenCalledTimes(1);
  expect(mockIssue).toHaveBeenCalledWith(scope, { kind: "prescription", items: [
    expect.objectContaining({ medicationId, refill: 0 }),
  ] });
});
it("does not issue another prescription if one already exists", async () => {
  mockFind.mockResolvedValue({ id: "saved", status: "ACTIVE" });
  open();
  confirm();
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  expect(mockIssue).not.toHaveBeenCalled();
});
it("retains rejected input without displaying technical validation errors", async () => {
  mockIssue.mockRejectedValue(new ApiError("consultationId must be a UUID", 422));
  open();
  confirm();
  expect(await screen.findByText(/Dokumen belum diterima/)).toBeTruthy();
  expect(screen.getByText(/Hapus Item QA/)).toBeTruthy();
  expect(screen.getByText(/Sesi belum dapat dikaitkan/)).toBeTruthy();
  expect(screen.queryByText(/UUID/)).toBeNull();
});
it("rechecks after timeout without automatically issuing again", async () => {
  mockIssue.mockRejectedValue(new Error("timeout"));
  open();
  confirm();
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  mockFind.mockResolvedValue({ id: "saved", status: "ACTIVE" });
  fireEvent.press(screen.getByText("Periksa status"));
  await waitFor(() => expect(refresh).toHaveBeenCalledTimes(2));
  expect(mockIssue).toHaveBeenCalledTimes(1);
});
it("does not silently convert an empty refill field from a restored draft to zero", () => {
  open("");
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen.getByText(/Periksa kembali rincian obat/)).toBeTruthy();
});

function ReferralEditor() {
  const [draft, set] = useState(newDocumentDraft("referral"));
  return <DocumentEditor scope={{ ...scope, kind: "referral" }} draft={draft}
    onChange={set} patient="Pasien QA" refresh={refresh} />;
}

it("requires a real referral reason and sends only the selected values after retry", async () => {
  const facility = { id: "clinic", name: "Klinik QA" };
  mockSearch.mockReset().mockResolvedValueOnce([facility]).mockResolvedValueOnce([
    { ...facility, referralReasons: [{ id: "r1", name: "Alasan QA" }] },
  ]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <ReferralEditor />
  </QueryClientProvider>);
  fireEvent.press(screen.getByText("Cari fasilitas"));
  fireEvent.press(await screen.findByText("Klinik QA"));
  fireEvent.press(screen.getByText("Reguler"));
  fireEvent.press(screen.getByText("Tinjau sebelum mengirim"));
  expect(Alert.alert).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText("Muat ulang alasan"));
  fireEvent.press(await screen.findByText("Alasan QA"));
  fireEvent.press(screen.getByText("Tinjau sebelum mengirim"));
  confirm();
  await waitFor(() => expect(mockIssue).toHaveBeenCalledTimes(1));
  expect(mockIssue.mock.calls[0][1].referral).toEqual(expect.objectContaining({
    reasonId: "r1", reasonName: "Alasan QA", destinationInstitutionId: "clinic", priority: false,
  }));
});

it("lets a practitioner correct a rejected prescription without retyping the other fields", async () => {
  mockIssue.mockRejectedValueOnce(new ApiError("items.0.frequency invalid", 422));
  open();
  confirm();
  await screen.findByText(/Dokumen belum diterima/);
  expect(screen.getByText(/Periksa frekuensi pada obat ke-1/)).toBeTruthy();
  fireEvent.press(screen.getByText("Ubah Item QA"));
  expect(screen.getByLabelText("Dosis dan satuan").props.value).toBe("QA");
  expect(screen.getByLabelText("Jumlah pengulangan").props.value).toBe("0");
  fireEvent.changeText(screen.getByLabelText("Frekuensi"), "B");
  fireEvent.press(screen.getByText("Tambahkan ke resep"));
  fireEvent.press(screen.getByText("Tinjau sebelum mengirim"));
  expect(Alert.alert).toHaveBeenLastCalledWith("Terbitkan resep?", expect.stringContaining(" · B · "), expect.any(Array));
  expect(mockIssue).toHaveBeenCalledTimes(1);
});

it("explains facility access denial without leaking the API message and preserves the city", async () => {
  mockSearch.mockReset().mockRejectedValueOnce(new ApiError("Access denied: Referral", 403));
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <ReferralEditor />
  </QueryClientProvider>);
  fireEvent.changeText(screen.getByLabelText("Kota tujuan"), "Jakarta");
  fireEvent.press(screen.getByText("Cari fasilitas"));
  expect(await screen.findByText(/Akses daftar fasilitas/)).toBeTruthy();
  expect(screen.getByLabelText("Kota tujuan").props.value).toBe("Jakarta");
  expect(screen.queryByText(/Access denied/)).toBeNull();
  expect(mockSearch).toHaveBeenCalledTimes(1);
  expect(mockIssue).not.toHaveBeenCalled();
});

it("never treats a failed refresh after an accepted prescription as a rejected submission", async () => {
  refresh.mockRejectedValueOnce(new ApiError("forbidden", 403));
  open();
  confirm();
  expect(await screen.findByText("Periksa status")).toBeTruthy();
  expect(mockIssue).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
});

it("clears old results when switching referral facilities", async () => {
  mockSearch.mockReset().mockResolvedValue([{ id: "clinic", name: "Klinik QA" }]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <ReferralEditor />
  </QueryClientProvider>);
  fireEvent.changeText(screen.getByLabelText("Kota tujuan"), "Jakarta");
  fireEvent.press(screen.getByText("Cari fasilitas"));
  fireEvent.press(await screen.findByText("Klinik QA"));
  fireEvent.press(screen.getByText("Ganti fasilitas"));
  expect(screen.queryByText("Klinik QA")).toBeNull();
  expect(screen.getByLabelText("Kota tujuan").props.value).toBe("");
});

it("marks incompatible catalog entries before the practitioner starts filling a prescription", async () => {
  mockSearch.mockReset().mockResolvedValue([
    { id: "01ARZ3NDEKTSV4RRFFQ69G5FAV", name: "Katalog QA" },
    { id: "a9354383-71af-4419-a211-fd9ddfaf500a", name: "Pilihan QA" },
  ]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <Editor />
  </QueryClientProvider>);
  fireEvent.changeText(screen.getByLabelText("Nama obat"), "QA");
  fireEvent.press(screen.getByText("Cari obat"));
  expect(await screen.findByText(/Katalog QA · Belum bisa diresepkan/)).toBeTruthy();
  fireEvent.press(screen.getByText("Pilihan QA"));
  expect(screen.getByLabelText("Dosis dan satuan")).toBeTruthy();
  expect(mockIssue).not.toHaveBeenCalled();
});

it("prevents stale facility reasons after the destination changes on refresh", async () => {
  const facility = { id: "clinic", name: "Nama lama" };
  mockSearch.mockReset().mockResolvedValueOnce([facility]).mockResolvedValueOnce([
    { ...facility, name: "Nama baru", referralReasons: [{ id: "r1", name: "Alasan baru" }] },
  ]);
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
    <ReferralEditor />
  </QueryClientProvider>);
  fireEvent.press(screen.getByText("Cari fasilitas"));
  fireEvent.press(await screen.findByText("Nama lama"));
  fireEvent.press(screen.getByText("Muat ulang alasan"));
  expect(await screen.findByText(/Pilih ulang fasilitas/)).toBeTruthy();
  expect(screen.queryByText("Alasan baru")).toBeNull();
  expect(mockIssue).not.toHaveBeenCalled();
});
