import { VStack, HStack, Text, Pressable } from "@/components/ui";
import { haptics } from "@/utils/haptics";
import type { RegisterStepRoleProps } from "./RegisterStepRole";
const SPECIALTIES = [
  "Psikologi Klinis Dewasa",
  "Anak & Remaja",
  "Trauma & PTSD",
  "Adiksi & Ketergantungan",
  "Neuropsikiatri & Mood Disorder",
];

type Props = Pick<
  RegisterStepRoleProps,
  | "selectedSpecialty"
  | "onSelectSpecialty"
>;

export function SpecialtyPicker({
  selectedSpecialty,
  onSelectSpecialty,
}: Props) {
  return (
    <>
      {/* Pilihan Spesialisasi Chips */}
      <VStack space="xs">
        <Text size="sm" className="text-sm font-semibold text-foreground mb-1">
          Fokus Spesialisasi
        </Text>
        <HStack space="xs" className="flex-wrap gap-1.5">
          {SPECIALTIES.map((spec) => {
            const isSelected = selectedSpecialty === spec;
            return (
              <Pressable
                key={spec}
                onPress={() => {
                  haptics.selection();
                  onSelectSpecialty(spec);
                }}
                className={`px-3 py-1.5 rounded-full border ${
                  isSelected
                    ? "bg-primary border-primary"
                    : "bg-muted/60 border-border active:bg-muted"
                }`}
              >
                <Text
                  size="sm"
                  className={`text-sm font-semibold ${
                    isSelected ? "text-primary-foreground font-bold" : "text-foreground font-medium"
                  }`}
                >
                  {spec}
                </Text>
              </Pressable>
            );
          })}
        </HStack>
      </VStack>
    </>
  );
}
