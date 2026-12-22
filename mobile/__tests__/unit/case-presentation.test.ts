import { caseBrief, offerTimeLeft } from "../../src/features/matching/war-room/caseBrief";
import { presentTriage } from "../../src/features/consultation/practitioner/presentTriage";

describe("Informasi sebelum klaim", () => {
  it.each([
    ["PRIORITY", "Prioritas"], ["critical", "Kritis"], ["ROUTINE", "Rutin"],
    ["UNKNOWN", "Urgensi belum tersedia"],
  ])("menampilkan %s terpisah dari jadwal", (acuity, label) => {
    expect(caseBrief({ acuity, onSchedule: true }).urgency).toBe(label);
  });
  it("tidak mengarang urgensi dan keluhan dari ringkasan", () => {
    expect(caseBrief({ summaryText: "Ringkasan" })).toEqual({
      urgency: "Urgensi belum tersedia", summary: "Ringkasan",
    });
  });
  it("mempertahankan prioritas saat detail parsial dan menghindari pengulangan", () => {
    const offer = caseBrief({ acuity: "PRIORITY", summaryText: "Contoh" });
    expect(caseBrief({ chiefComplaint: " Contoh " }, offer)).toEqual({
      urgency: "Prioritas", chiefComplaint: "Contoh",
    });
  });
});

describe("Konteks pasien", () => {
  const record = { patientId: "one", level: "RED", score: 0, questionnaireType: "PHQ_9",
    disposition: "CRISIS", hasRedFlags: true };
  it("menyembunyikan data tanpa kecocokan pasien", () => {
    expect(presentTriage("other", record)).toBeUndefined();
    expect(presentTriage(undefined, record)).toBeUndefined();
    expect(presentTriage("one")).toBeUndefined();
  });
  it("memisahkan peringatan, urgensi, skor dan keputusan", () => {
    expect(presentTriage("one", record)).toMatchObject({
      hasRedFlags: true, levelLabel: "Merah", score: 0, decisionLabel: "Krisis",
    });
  });
});

it("menghitung sisa waktu dari tenggat yang sama saat membuka detail", () => {
  const deadline = "2026-12-21T12:00:00Z";
  const end = Date.parse(deadline);
  expect(offerTimeLeft(deadline, end - 62000)).toBe("01:02");
  expect(offerTimeLeft(deadline, end - 500)).toBe("00:01");
  expect(offerTimeLeft(deadline, end + 1000)).toBe("00:00");
  expect(offerTimeLeft(null, end)).toBe("—");
});
