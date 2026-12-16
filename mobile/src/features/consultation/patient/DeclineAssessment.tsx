import { useRef, useState } from "react";
import { TextInput } from "react-native";
import { Button, ButtonText, Text, VStack } from "@/components/ui";
import { useDeclineConsultationAssessment } from "@/hooks/queries/consultationClinical";

interface Props {
  consultationId: string;
  assessmentId: string;
  children?: React.ReactNode;
}

export function DeclineAssessment({ consultationId, assessmentId, children }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const lock = useRef(false);
  const decline = useDeclineConsultationAssessment();
  const trimmed = reason.trim();
  const valid = trimmed.length >= 5 && trimmed.length <= 500;

  async function confirm() {
    if (lock.current || !valid) return;
    lock.current = true;
    try {
      await decline.mutateAsync({ consultationId, assessmentId, reason: trimmed });
      setOpen(false);
    } catch {
      // The mutation state renders a retry message without discarding the reason.
      lock.current = false;
    }
  }

  if (!open) {
    return (
      <>
        {children}
        <Button variant="outline" onPress={() => setOpen(true)}>
          <ButtonText>Tolak asesmen</ButtonText>
        </Button>
      </>
    );
  }
  return (
    <VStack space="sm" className="p-4">
      <Text bold>Mengapa Anda menolak asesmen ini?</Text>
      <Text>Alasan akan dicatat dalam sesi. Tulis 5–500 karakter.</Text>
      <TextInput
        accessibilityLabel="Alasan menolak asesmen"
        multiline
        maxLength={500}
        editable={!decline.isPending}
        value={reason}
        onChangeText={setReason}
        className="min-h-[88px] rounded-xl border border-border p-3 text-foreground"
      />
      {decline.isError && (
        <Text accessibilityRole="alert">Penolakan belum terkonfirmasi. Periksa sesi dan coba lagi.</Text>
      )}
      <Button isDisabled={!valid || decline.isPending} onPress={confirm}>
        <ButtonText>{decline.isPending ? "Mengirim…" : "Konfirmasi penolakan"}</ButtonText>
      </Button>
      <Button variant="outline" isDisabled={decline.isPending} onPress={() => setOpen(false)}>
        <ButtonText>Batal</ButtonText>
      </Button>
    </VStack>
  );
}
