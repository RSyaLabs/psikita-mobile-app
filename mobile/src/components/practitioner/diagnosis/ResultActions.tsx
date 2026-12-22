import React from "react";
import { Keyboard } from "react-native";
import { Button, ButtonText, Pressable, Text, VStack } from "@/components/ui";
import type { CompleteSessionResultViewProps } from "./CompleteSessionResultView";

type Props = Pick<
  CompleteSessionResultViewProps,
  | "advice"
  | "isReadOnly"
  | "isSubmitting"
  | "isSavingDraft"
  | "onSubmitResult"
  | "onSaveDraftAndExit"
  | "onBack"
> & { nextLabel?: string; onNext: () => void };

export function ResultActions({
  advice,
  isReadOnly,
  isSubmitting,
  isSavingDraft,
  onSubmitResult,
  onSaveDraftAndExit,
  onBack,
  nextLabel,
  onNext,
}: Props) {
  const [typing, setTyping] = React.useState(false);
  React.useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (typing && !isReadOnly) {
    return (
      <Pressable
        accessibilityRole="button"
        className="min-h-[48px] items-end justify-center border-t border-border bg-card px-4"
        onPress={() => Keyboard.dismiss()}
      >
        <Text bold className="text-primary">Tutup papan ketik</Text>
      </Pressable>
    );
  }
  const isComplete = !nextLabel;
  return (
    <>
      {/* Footer Actions */}
      <VStack className="p-4 border-t border-border bg-card gap-2">
        {isReadOnly ? (
          <Button
            className="h-[52px] rounded-xl bg-foreground"
            onPress={onBack}
          >
            <ButtonText className="font-semibold text-background">
              Kembali
            </ButtonText>
          </Button>
        ) : (
          <>
            {nextLabel && !isSubmitting && !isSavingDraft && (
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Buka bagian yang belum lengkap"
                className="min-h-[48px] justify-center rounded-xl bg-muted px-3 py-2"
                onPress={onNext}
              >
                <Text size="sm" className="text-muted-foreground">Wajib sebelum dikirim</Text>
                <Text bold size="sm" className="text-primary">{nextLabel} ›</Text>
              </Pressable>
            )}
            <Button
              isDisabled={!isComplete || isSubmitting || isSavingDraft}
              className={`h-[52px] rounded-xl ${
                isComplete && !isSubmitting && !isSavingDraft
                  ? "bg-foreground"
                  : "bg-muted opacity-60 border border-border"
              }`}
              onPress={() => onSubmitResult({ advice })}
            >
              <ButtonText
                className={`font-semibold ${
                  isComplete && !isSubmitting && !isSavingDraft
                    ? "text-background"
                    : "text-muted-foreground"
                }`}
              >
                {isSubmitting ? "Mengirim..." : "Kirim Hasil"}
              </ButtonText>
            </Button>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Simpan dan lanjutkan nanti"
              accessibilityState={{
                disabled: isSavingDraft || isSubmitting,
                busy: isSavingDraft,
              }}
              disabled={isSavingDraft || isSubmitting}
              onPress={onSaveDraftAndExit}
              className="min-h-[48px] items-center justify-center"
            >
              <Text size="sm" bold className="text-foreground">
                {isSavingDraft ? "Menyimpan draf…" : "Simpan & lanjutkan nanti"}
              </Text>
            </Pressable>
          </>
        )}
      </VStack>
    </>
  );
}
