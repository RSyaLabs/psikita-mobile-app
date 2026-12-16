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
> & { isComplete: boolean };

export function ResultActions({
  advice,
  isReadOnly,
  isSubmitting,
  isSavingDraft,
  onSubmitResult,
  onSaveDraftAndExit,
  onBack,
  isComplete,
}: Props) {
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
              className="min-h-[44px] items-center justify-center"
            >
              <Text size="sm" bold className="text-foreground">
                {isSavingDraft ? "Menyimpan draft..." : "Simpan & lanjutkan nanti"}
              </Text>
            </Pressable>
          </>
        )}
      </VStack>
    </>
  );
}
