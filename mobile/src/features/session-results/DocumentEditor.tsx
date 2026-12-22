import { ApiError } from "@/api/response";
import React, { useRef, useState } from "react";
import { Alert, Linking, TextInput } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Button, ButtonText, Text, VStack } from "@/components/ui";
import { findDocument, getReferralReasons, issueDocument, searchCatalog } from "./documents";
import type { DocumentScope, Submission } from "./documents";
import { blankLine, medicationIdSchema, prescriptionConsultationIdSchema, prescriptionValidationHint, type DocumentDraft } from "./documentDraft";

type Props = {
  draft: DocumentDraft;
  onChange: (draft: DocumentDraft) => void;
  scope: DocumentScope;
  patient: string;
  refresh: () => Promise<unknown>;
};

function DocumentHelp() {
  const contact = () => {
    void Linking.openURL("mailto:support@seraphany.id").catch(() =>
      Alert.alert("Bantuan dokumen", "Hubungi support@seraphany.id tanpa menyertakan data pasien."),
    );
  };
  return (
    <Button variant="link" className="min-h-[48px]" onPress={contact}>
      <ButtonText>Hubungi bantuan</ButtonText>
    </Button>
  );
}

const fields = [
  ["dosage", "Dosis dan satuan"], ["frequency", "Frekuensi"],
  ["duration", "Lama penggunaan"], ["refill", "Jumlah pengulangan"],
  ["instructions", "Petunjuk penggunaan (opsional)"], ["indication", "Indikasi (opsional)"],
] as const;
export function DocumentEditor({ scope, patient, refresh, draft, onChange }: Props) {
  const rx = scope.kind === "prescription";
  const incompatibleSession = rx && !prescriptionConsultationIdSchema.safeParse(scope.consultationId).success;
  const { term, choice, description, priority, line, items, uncertain } = draft;
  const update = (patch: Partial<DocumentDraft>) => onChange({ ...draft, ...patch });
  const [search, setSearch] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const lookup = !rx && choice ? term.trim() : search;
  const options = useQuery({
    queryKey: ["clinical-catalog", scope.practitionerId, scope.kind, scope.consultationId, scope.patientId, lookup],
    enabled: lookup !== undefined && !uncertain && !incompatibleSession,
    queryFn: ({ signal }) => searchCatalog(scope, lookup ?? "", signal),
    retry: false,
  });

  const accessDenied = options.error instanceof ApiError && options.error.statusCode === 403;
  const facilityError = "Akses daftar fasilitas belum tersedia untuk sesi ini. Hubungi bantuan jika kendala berlanjut.";
  const facility = !rx && choice && options.isSuccess && !options.isFetching
    ? options.data.find(entry => entry.id === choice.id && entry.name === choice.name)
    : undefined;
  const catalog = useQuery({
    queryKey: ["referral-reasons", scope.practitionerId, scope.consultationId, facility?.id],
    enabled: !!facility && !uncertain,
    refetchOnMount: "always",
    queryFn: ({ signal }) => getReferralReasons(signal),
    retry: false,
  });
  const loadingReasons = options.isFetching || (!!facility && catalog.isFetching);
  const reasons = facility && catalog.isSuccess && !loadingReasons ? catalog.data : [];
  const reason = reasons.find(r => r.id === draft.reason?.id && r.name === draft.reason.name);

  async function send(payload: Submission) {
    if (lock.current || incompatibleSession) return;
    lock.current = true;
    setBusy(true);
    setError("");
    let stage: "lookup" | "issuing" | "refresh" = "lookup";
    try {
      const existing = await findDocument(scope);
      if (!existing) {
        stage = "issuing";
        update({ uncertain: true });
        await issueDocument(scope, payload);
      }
      stage = "refresh";
      await refresh();
    } catch (failure) {
      if (stage === "refresh") {
        update({ uncertain: true });
        setError("Dokumen belum dapat ditampilkan. Periksa status sebelum melanjutkan.");
      } else if (stage === "lookup") {
        setError("Dokumen sebelumnya belum bisa diperiksa. Isian tetap tersedia.");
      } else if (payload.kind === "referral" && failure instanceof ApiError && failure.statusCode === 404) {
        update({ uncertain: false, reason: undefined });
        void catalog.refetch();
        setError("Rujukan belum diterima. Periksa tujuan dan pilih ulang alasan rujukan.");
      } else if (failure instanceof ApiError && [400, 403, 422].includes(failure.statusCode)) {
        update({ uncertain: false });
        const hint = payload.kind === "prescription" && failure.statusCode !== 403
          ? prescriptionValidationHint(failure.message, payload.items.length, failure.details) : undefined;
        setError(failure.statusCode === 403
          ? "Anda tidak dapat menerbitkan dokumen untuk sesi ini. Periksa kewenangan akun Anda."
          : `Dokumen belum diterima. Isian tetap tersedia. ${hint ?? "Periksa rincian atau hubungi bantuan jika kendala berulang."}`);
      } else {
        setError("Pengiriman belum terkonfirmasi. Periksa status sebelum mencoba lagi.");
        await refresh().catch(() => setError("Status belum bisa diperiksa. Coba lagi setelah koneksi pulih."));
      }
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  async function recheck() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const existing = await findDocument(scope);
      if (existing) await refresh();
      else update({ uncertain: false });
    } catch {
      setError("Status belum bisa diperiksa. Coba lagi setelah koneksi pulih.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function confirm() {
    if (lock.current || busy || incompatibleSession) return;
    let payload: Submission;
    let summary: string;
    if (rx) {
      if (!items.length || choice) return;
      if (items.some(i => !medicationIdSchema.safeParse(i.medicine.id).success)) {
        setError("Obat tidak dikenali. Hapus obat tersebut dan pilih ulang dari daftar.");
        return;
      }
      if (items.some(i => !i.dosage.trim() || !i.frequency.trim() ||
          !i.duration.trim() || !/^\d+$/.test(i.refill) || !Number.isSafeInteger(Number(i.refill))) ||
          new Set(items.map(i => i.medicine.id)).size !== items.length) {
        setError("Periksa kembali rincian obat. Hapus dan tambahkan ulang obat yang belum lengkap atau tercantum dua kali.");
        return;
      }
      payload = { kind: "prescription", items: items.map(({ medicine, refill, instructions, indication, ...rest }) => ({
        ...rest, medicationId: medicine.id, refill: Number(refill),
        instructions: instructions.trim() || undefined, indication: indication.trim() || undefined,
      })) };
      summary = items.map(i => [i.medicine.name, i.dosage, i.frequency, i.duration,
        `Pengulangan: ${i.refill}`, i.instructions, i.indication].filter(Boolean).join(" · ")).join("\n");
    } else {
      if (!choice || !reason || priority === undefined) return;
      payload = { kind: "referral", referral: {
        destinationInstitutionId: choice.id, reasonId: reason.id, priority,
      } };
      summary = [choice.name, reason.name, reason.description, priority ? "Prioritas" : "Reguler"].filter(Boolean).join("\n");
    }
    Alert.alert(rx ? "Terbitkan resep?" : "Ajukan rujukan?", [patient, summary].join("\n\n"), [
      { text: "Periksa kembali", style: "cancel" },
      { text: rx ? "Terbitkan" : "Ajukan", onPress: () => void send(payload) },
    ]);
  }

  if (uncertain) return (
    <VStack space="sm">
      <Text>{busy ? "Memeriksa dokumen…" : "Status dokumen belum terkonfirmasi. Periksa kembali sebelum mencoba mengirim ulang."}</Text>
      {!!error && <Text accessibilityRole="alert">{error}</Text>}
      <Button isDisabled={busy} onPress={recheck}><ButtonText>Periksa status</ButtonText></Button>
    </VStack>
  );
  if (incompatibleSession) return (
    <VStack space="sm">
      <Text accessibilityRole="alert" className="p-3">
        Resep belum bisa diterbitkan untuk sesi ini. Isian Anda tetap tersedia.
      </Text>
      <DocumentHelp />
    </VStack>
  );
  const canAdd = choice &&
    line.dosage.trim() && line.frequency.trim() && line.duration.trim() &&
    /^\d+$/.test(line.refill) && Number.isSafeInteger(Number(line.refill));
  const label = rx ? "Nama obat" : "Kota tujuan";
  return (
    <VStack space="sm" className="p-3 border border-border rounded-xl">
      <Text bold>{rx ? "Resep pasien" : "Surat rujukan"}</Text>
      {!!error && <Text accessibilityRole="alert">{error}</Text>}
      {items.map((row, i) => (
        <VStack key={row.medicine.id} space="xs">
          <Button variant="outline" isDisabled={busy || Boolean(choice)} onPress={() => {
            const { medicine, ...details } = row;
            setSearch(undefined);
            setError("");
            update({ choice: medicine, line: details, term: "" });
          }}>
            <ButtonText>Ubah {row.medicine.name}</ButtonText>
          </Button>
          <Button variant="outline" isDisabled={busy || Boolean(choice)}
            onPress={() => update({ items: items.filter((_, index) => index !== i) })}>
            <ButtonText>Hapus {row.medicine.name} · {row.dosage}</ButtonText>
          </Button>
        </VStack>
      ))}
      {choice ? (
        <VStack space="sm">
          <Text bold>{choice.name}</Text>
          <Button variant="outline" isDisabled={busy} onPress={() => {
            const clear = () => {
              setSearch(undefined);
              setError("");
              update({ choice: undefined, reason: undefined, line: blankLine, term: "" });
            };
            if (!rx || !Object.values(line).some(Boolean)) return clear();
            Alert.alert("Ganti obat?", "Isian obat ini akan dihapus. Obat yang sudah ditambahkan tetap tersimpan.", [
              { text: "Batal", style: "cancel" }, { text: "Ganti", onPress: clear },
            ]);
          }}><ButtonText>{rx ? "Ganti obat" : "Ganti fasilitas"}</ButtonText></Button>
        </VStack>
      ) : <>
      <TextInput accessibilityLabel={label} placeholder={label} value={term} editable={!busy}
        className="rounded-xl p-3 border border-border text-foreground"
        onChangeText={value => { setSearch(undefined); update({ term: value }); }} />
      <Button variant="outline" isDisabled={busy || options.isFetching || (rx && term.trim().length < 2)}
        onPress={() => search === term.trim() ? void options.refetch() : setSearch(term.trim())}>
        <ButtonText>{options.isFetching ? "Mencari…" : rx ? "Cari obat" : "Cari fasilitas"}</ButtonText>
      </Button>
      {options.isError && <Text accessibilityRole="alert">
        {!rx && accessDenied
          ? facilityError
          : "Pencarian gagal. Coba kembali."}
      </Text>}
      {!rx && accessDenied && !choice && <DocumentHelp />}
      {options.isSuccess && !options.data.length && <Text>Tidak ada hasil.</Text>}
      {options.isSuccess && options.data.map(entry => rx && !medicationIdSchema.safeParse(entry.id).success ? (
        <Text key={entry.id}>{entry.name} · Belum bisa diresepkan. Hubungi bantuan untuk memeriksa daftar obat.</Text>
      ) : (
        <Button key={entry.id} isDisabled={busy || items.some(row => row.medicine.id === entry.id)} variant="outline"
          onPress={() => {
            setError("");
            if (rx) setSearch(undefined);
            update({ choice: { id: entry.id, name: entry.name }, line: blankLine });
          }}>
          <ButtonText>{entry.name}</ButtonText>
        </Button>
      ))}
      </>}
      {choice && rx && <>
        {fields.map(([key, name]) => (
          <TextInput key={key} accessibilityLabel={name} placeholder={name} value={line[key]} editable={!busy}
            keyboardType={key === "refill" ? "number-pad" : "default"}
            className="rounded-xl p-3 border border-border text-foreground"
            onChangeText={value => update({ line: { ...line, [key]: value } })} />
        ))}
        <Button isDisabled={busy || !canAdd} onPress={() => {
          if (!choice || !canAdd) return;
          const next = { ...line, medicine: choice };
          const updated = items.some(i => i.medicine.id === choice.id)
            ? items.map(i => i.medicine.id === choice.id ? next : i)
            : [...items, next];
          update({ items: updated, line: blankLine, choice: undefined, term: "" });
          setSearch(undefined);
        }}><ButtonText>Tambahkan ke resep</ButtonText></Button>
      </>}
      {!rx && <>
        <Text bold>Alasan rujukan</Text>
        {!choice && <Text>Pilih fasilitas untuk melihat pilihan alasan.</Text>}
        {choice && loadingReasons && <Text>Memuat alasan rujukan…</Text>}
        {choice && !loadingReasons && !reasons.length && <>
          <Text accessibilityRole="alert">{accessDenied ? facilityError
            : catalog.error instanceof ApiError && catalog.error.statusCode === 403 ? "Akses daftar alasan rujukan belum tersedia."
            : options.isError || catalog.isError ? "Alasan rujukan belum bisa dimuat. Coba lagi."
            : !facility ? "Data tujuan berubah. Pilih ulang fasilitas sebelum mengajukan rujukan."
            : "Daftar alasan belum tersedia. Rujukan belum dapat diajukan."}</Text>
          <Button variant="outline" isDisabled={busy} onPress={() => { if (facility) void catalog.refetch(); else void options.refetch(); }}>
            <ButtonText>Muat ulang alasan</ButtonText>
          </Button>
          <DocumentHelp />
        </>}
        {reasons.map(entry => (
          <Button key={entry.id} isDisabled={busy} variant={reason?.id === entry.id ? "default" : "outline"}
            onPress={() => update({ reason: entry })}><ButtonText>{entry.name}</ButtonText></Button>
        ))}
        {!!reason?.description && <Text>{reason.description}</Text>}
        {!!description && <Text>Catatan draf lama (tidak dikirim): {description}</Text>}
        {[false, true].map(flag => (
          <Button key={String(flag)} isDisabled={busy} variant={priority === flag ? "default" : "outline"}
            onPress={() => update({ priority: flag })}><ButtonText>{flag ? "Prioritas" : "Reguler"}</ButtonText></Button>
        ))}
      </>}
      <Button isDisabled={busy || (rx ? !items.length || !!choice : !choice || !reason || priority === undefined)}
        onPress={confirm}><ButtonText>{busy ? "Menyimpan…" : "Tinjau sebelum mengirim"}</ButtonText></Button>
    </VStack>
  );
}
