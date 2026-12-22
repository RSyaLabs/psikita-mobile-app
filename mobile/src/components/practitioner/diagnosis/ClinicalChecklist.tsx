import { Box, HStack, Pressable, Text, Textarea, TextareaInput, VStack } from "@/components/ui";
import { Check, Circle } from "lucide-react-native";
import type { CompleteSessionResultViewProps } from "./CompleteSessionResultView";

type Props = Pick<
  CompleteSessionResultViewProps,
  | "clinicalNote"
  | "initialDiagnosis"
  | "documentReady"
  | "isReadOnly"
  | "onOpenClinicalDecision"
  | "onViewNotes"
> & { noteReady: boolean; busy: boolean; hasDiagnosis: boolean; documentRequired: boolean; prescriptionLabel: string };

export function ClinicalChecklist({
  clinicalNote,
  initialDiagnosis,
  documentReady,
  isReadOnly,
  onOpenClinicalDecision,
  onViewNotes,
  noteReady,
  busy,
  hasDiagnosis,
  documentRequired,
  prescriptionLabel,
}: Props) {
  return (
    <>
      {/* Checklist / Read-only Summary */}
      <Box className="border border-border rounded-2xl bg-card overflow-hidden">
        {/* Item 1: Catatan Klinis Final */}
        <HStack className="items-center justify-between p-3.5">
          <HStack space="sm" className="items-center flex-1 pr-2">
            <Box className="w-6 h-6 rounded-full bg-foreground items-center justify-center">
              {noteReady ? <Check size={14} color="#ffffff" strokeWidth={3} /> : <Circle size={14} color="#ffffff" />}
            </Box>
            <Text size="sm" className="text-foreground flex-1">
              {clinicalNote ? "Catatan klinis pribadi" : "Catatan klinis final"}
            </Text>
          </HStack>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Lihat catatan klinis"
            disabled={busy}
            onPress={onViewNotes}
            className="min-h-[48px] min-w-[48px] items-center justify-center px-2"
          >
            <Text size="sm" bold className="text-foreground">
              Lihat
            </Text>
          </Pressable>
        </HStack>

        <Box className="border-t border-dashed border-border" />

        {clinicalNote && (
          <VStack className="px-4 pb-4 gap-2">
            <Text size="sm">Keluhan yang disampaikan pasien</Text>
            <Textarea className="h-[76px]"><TextareaInput accessibilityLabel="Keluhan yang disampaikan pasien" editable={!busy && !isReadOnly} value={clinicalNote.reported} onChangeText={clinicalNote.onReported} /></Textarea>
            <Text size="sm">Observasi praktisi</Text>
            <Textarea className="h-[76px]"><TextareaInput accessibilityLabel="Observasi praktisi" editable={!busy && !isReadOnly} value={clinicalNote.observed} onChangeText={clinicalNote.onObserved} /></Textarea>
          </VStack>
        )}
        {/* Item 2: Diagnosis */}
        <HStack className="items-center justify-between p-3.5">
          <HStack space="sm" className="items-center flex-1 pr-2">
            {hasDiagnosis ? (
              <Box className="w-6 h-6 rounded-full bg-foreground items-center justify-center">
                <Check size={14} color="#ffffff" strokeWidth={3} />
              </Box>
            ) : (
              <Circle size={24} color="#262130" strokeWidth={2} />
            )}
            <VStack className="flex-1 gap-0.5">
              <Text size="sm" bold className="text-foreground">
                Diagnosis / asesmen profesional
              </Text>
              {hasDiagnosis ? (
                <Text size="sm" className="text-muted-foreground">
                  {initialDiagnosis}
                </Text>
              ) : isReadOnly ? (
                <Text size="sm" className="text-muted-foreground">
                  Tidak ada diagnosis tercatat.
                </Text>
              ) : null}
            </VStack>
          </HStack>
          {!isReadOnly && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Isi diagnosis"
              disabled={busy}
              onPress={onOpenClinicalDecision}
              className="min-h-[48px] min-w-[48px] items-center justify-center px-2"
            >
              <Text size="sm" bold className="text-foreground">
                {hasDiagnosis ? "Ubah" : "Isi"}
              </Text>
            </Pressable>
          )}
        </HStack>

        <Box className="border-t border-dashed border-border" />

        {/* Item 3: Resep / Rujukan */}
        <HStack className="items-center justify-between p-3.5">
          <HStack space="sm" className="items-center flex-1 pr-2">
            <Box className="w-6 h-6 rounded-full bg-foreground items-center justify-center">
              {!documentRequired ? <Text className="text-white">–</Text> : documentReady || isReadOnly ? <Check size={14} color="#ffffff" strokeWidth={3} /> : <Circle size={14} color="#ffffff" />}
            </Box>
            <Text size="sm" className="text-foreground flex-1">
              {prescriptionLabel}
            </Text>
          </HStack>
          {!isReadOnly && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah opsi resep atau rujukan"
              disabled={busy}
              onPress={onOpenClinicalDecision}
              className="min-h-[48px] min-w-[48px] items-center justify-center px-2"
            >
              <Text size="sm" bold className="text-foreground">
                Ubah
              </Text>
            </Pressable>
          )}
        </HStack>
      </Box>

    </>
  );
}
