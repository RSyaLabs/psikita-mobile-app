import React, { useRef, useState } from "react";
import { TextInput } from "react-native";
import { Button, ButtonText, Card, Text } from "@/components/ui";
import { cdssService, type CdssAlertDto } from "@/api/cdss.service";

interface Props {
  alerts: CdssAlertDto[];
  refresh: () => Promise<unknown>;
  loading: boolean;
  failed: boolean;
  disabled: boolean;
}

export function ClinicalAlerts({ alerts, refresh, loading, failed, disabled }: Props) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function acknowledge(alert: CdssAlertDto) {
    const reason = notes[alert.id]?.trim();
    if (!reason || lock.current || disabled || loading || failed ||
        alert.status !== "OPEN" || alert.severity !== "CRITICAL") return;
    lock.current = true;
    setBusy(alert.id);
    setError("");
    try {
      await cdssService.acknowledgeAlert(alert, reason);
    } catch {
      setError(alert.id);
    } finally {
      try {
        await refresh();
      } catch {
        setError(alert.id);
      }
      lock.current = false;
      setBusy("");
    }
  }

  if (loading && !alerts.length) return <Text>Memeriksa peringatan klinis…</Text>;
  if (failed) return (
    <Card>
      <Text>Peringatan klinis belum bisa dimuat.</Text>
      <Button isDisabled={loading} onPress={() => void refresh().catch(() => setError("refresh"))}><ButtonText>Coba lagi</ButtonText></Button>
    </Card>
  );
  return <>{alerts.map(alert => (
    <Card key={alert.id} className="border border-amber-500 rounded-2xl p-4 gap-2">
      <Text bold>{alert.severity === "CRITICAL" ? "Peringatan kritis" : "Peringatan klinis"}</Text>
      <Text>{alert.message}</Text>
      {alert.status === "OPEN" && alert.severity === "CRITICAL" && (
        <>
          <TextInput
            accessibilityLabel="Alasan konfirmasi peringatan"
            multiline
            maxLength={2000}
            placeholder="Jelaskan hasil tinjauan Anda"
            className="min-h-[80px] rounded-xl border border-border p-3 text-foreground"
            editable={!disabled && !busy}
            value={notes[alert.id] ?? ""}
            onChangeText={text => setNotes(prev => ({ ...prev, [alert.id]: text }))}
          />
          {error === alert.id && <Text accessibilityRole="alert">Konfirmasi belum tersimpan. Coba lagi.</Text>}
          <Button isDisabled={disabled || loading || !!busy || !notes[alert.id]?.trim()}
            onPress={() => void acknowledge(alert)}>
            <ButtonText>{busy === alert.id ? "Menyimpan…" : "Saya sudah meninjau peringatan"}</ButtonText>
          </Button>
        </>
      )}
    </Card>
  ))}</>;
}
